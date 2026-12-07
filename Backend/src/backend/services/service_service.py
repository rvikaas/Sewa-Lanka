from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from gemini.gemini import generate_event_announcement
from models.event_announcement import EventAnnouncement
from models.event_service import EventService
from models.mobile_event import MobileEvent
from models.service import Service
from citizen.feedback_service import CitizenFeedbackService
from models.service_availability import ServiceAvailability
from services.availability_scheduler import (
    find_common_availability,
    get_service_availability_ranges,
)
from services.serviceSchema import (
    ServiceAvailabilityBatchCreate,
    ServiceProfileUpdate,
)
from services.service_repository import ServiceRepository


class ServiceService:

    @staticmethod
    async def _get_service(
        db: AsyncSession,
        user_id: UUID
    ) -> Service:
        service = await ServiceRepository.get_service_by_user_id(
            db, user_id
        )

        if not service:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Service profile not found"
            )

        return service

    @staticmethod
    async def get_events(
        db: AsyncSession,
        user_id: UUID
    ):
        service = await ServiceService._get_service(db, user_id)
        return await ServiceRepository.get_events(db, service.service_id)

    @staticmethod
    async def get_requests(
        db: AsyncSession,
        user_id: UUID
    ):
        service = await ServiceService._get_service(db, user_id)
        return await ServiceRepository.get_requests(db, service.service_id)

    @staticmethod
    async def get_event(
        db: AsyncSession,
        user_id: UUID,
        event_id: UUID
    ):
        service = await ServiceService._get_service(db, user_id)
        event = await ServiceRepository.get_event(
            db, service.service_id, event_id
        )

        if not event:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Assigned event not found"
            )

        return event

    @staticmethod
    async def update_profile(
        db: AsyncSession,
        user_id: UUID,
        data: ServiceProfileUpdate
    ):
        service = await ServiceService._get_service(db, user_id)
        return await ServiceRepository.update_service(
            db, service, data.model_dump(exclude_unset=True)
        )

    @staticmethod
    async def get_feedback(db: AsyncSession, user_id: UUID):
        service = await ServiceService._get_service(db, user_id)
        return await CitizenFeedbackService.get_by_service(db, service.service_id)

    @staticmethod
    async def respond_to_event(
        db: AsyncSession,
        user_id: UUID,
        event_id: UUID,
        response: str
    ):
        service = await ServiceService._get_service(db, user_id)
        event = await ServiceRepository.get_event_for_update(
            db, event_id
        )

        if not event:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Assigned event not found"
            )

        assignment = await ServiceRepository.get_event_assignment(
            db, service.service_id, event_id
        )

        if not assignment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Assigned event not found"
            )

        if event.status != "draft" or event.start_datetime is None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Event has no scheduled date to respond to"
            )

        if assignment.confirmation_status != "pending":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Event assignment has already been answered"
            )

        now = datetime.now(timezone.utc)
        assignment.confirmation_status = response
        assignment.responded_at = now
        assignments = await ServiceRepository.get_event_assignments(
            db, event_id
        )

        if response == "rejected":
            await ServiceService._reschedule_rejected_event(
                db, event, assignments, now
            )
            return None

        if assignments and all(
            item.confirmation_status == "accepted"
            for item in assignments
        ):
            citizens = await ServiceRepository.get_event_citizens(
                db, event_id
            )
            announcements = []
            language_content: dict[str, str] = {}

            try:
                for citizen_id, preferred_language in citizens:
                    language_code, language_name = (
                        ServiceService._announcement_language(
                            preferred_language
                        )
                    )
                    if language_code not in language_content:
                        content = await generate_event_announcement(
                            event_details={
                                "event_name": event.event_name,
                                "target_location": event.target_location,
                                "venue": event.venue,
                                "submission_deadline": event.submission_deadline,
                                "start_datetime": event.start_datetime,
                                "end_datetime": event.end_datetime
                            },
                            language=language_name
                        )
                        language_content[language_code] = content.content

                    announcements.append(
                        EventAnnouncement(
                            event_id=event_id,
                            citizen_id=citizen_id,
                            announcement_type="event",
                            language=language_code,
                            content=language_content[language_code],
                            status="published",
                            published_at=now
                        )
                    )

            except Exception as exc:
                await db.rollback()
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail="Unable to generate citizen event announcements"
                ) from exc

            event.status = "published"
            await ServiceRepository.commit_event_workflow(
                db, event, assignments, announcements
            )
            return None

        await ServiceRepository.commit_event_workflow(
            db, event, assignments
        )
        return None

    @staticmethod
    def _announcement_language(
        preferred_language: str | None
    ) -> tuple[str, str]:
        if not preferred_language or not preferred_language.strip():
            return "en", "English"

        language = preferred_language.strip()
        normalized = language.lower().replace("_", "-").split("-", 1)[0]
        supported_languages = {
            "en": ("en", "English"),
            "english": ("en", "English"),
            "si": ("si", "Sinhala"),
            "sinhala": ("si", "Sinhala"),
            "ta": ("ta", "Tamil"),
            "tamil": ("ta", "Tamil")
        }

        return supported_languages.get(
            normalized,
            ("en", "English")
        )

    @staticmethod
    async def _reschedule_rejected_event(
        db: AsyncSession,
        event: MobileEvent,
        assignments: list[EventService],
        now: datetime
    ):
        rejected_start = event.start_datetime
        next_day = rejected_start.replace(
            hour=0,
            minute=0,
            second=0,
            microsecond=0
        ) + timedelta(days=1)
        service_ids = [item.service_id for item in assignments]
        ranges_by_service = await get_service_availability_ranges(
            db, service_ids
        )
        slot = find_common_availability(ranges_by_service, next_day)

        if slot is None:
            event.start_datetime = None
            event.end_datetime = None
            event.availability_search_after = next_day
            for item in assignments:
                item.confirmation_status = "awaiting_schedule"
                item.invited_at = None
                item.responded_at = None
        else:
            event.start_datetime, event.end_datetime = slot
            event.availability_search_after = None
            for item in assignments:
                item.confirmation_status = "pending"
                item.invited_at = now
                item.responded_at = None

        await ServiceRepository.commit_event_workflow(
            db, event, assignments
        )

    @staticmethod
    async def get_announcements(
        db: AsyncSession,
        user_id: UUID
    ):
        service = await ServiceService._get_service(db, user_id)
        return await ServiceRepository.get_announcements(
            db, service.service_id
        )

    @staticmethod
    async def get_announcement(
        db: AsyncSession,
        user_id: UUID,
        announcement_id: UUID
    ):
        service = await ServiceService._get_service(db, user_id)
        announcement = await ServiceRepository.get_announcement(
            db, service.service_id, announcement_id
        )

        if not announcement:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Announcement not found"
            )

        return announcement

    @staticmethod
    async def get_availability(
        db: AsyncSession,
        user_id: UUID
    ):
        service = await ServiceService._get_service(db, user_id)
        return await ServiceRepository.get_availability(
            db, service.service_id
        )

    @staticmethod
    async def set_availability(
        db: AsyncSession,
        user_id: UUID,
        data: ServiceAvailabilityBatchCreate
    ):
        service = await ServiceService._get_service(db, user_id)
        availability = [
            ServiceAvailability(
                service_id=service.service_id,
                start_datetime=slot.start_datetime,
                end_datetime=slot.end_datetime,
                availability_status="available"
            )
            for slot in data.availability
        ]

        return await ServiceRepository.create_availability(
            db, availability
        )

    @staticmethod
    async def accept_event(
        db: AsyncSession,
        user_id: UUID,
        event_id: UUID
    ):
        return await ServiceService.respond_to_event(
            db, user_id, event_id, "accepted"
        )

    @staticmethod
    async def reject_event(
        db: AsyncSession,
        user_id: UUID,
        event_id: UUID
    ):
        return await ServiceService.respond_to_event(
            db, user_id, event_id, "rejected"
        )
