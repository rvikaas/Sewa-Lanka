import logging
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from uuid import UUID

from fastapi import HTTPException, status
from google.genai.errors import APIError
from sqlalchemy.ext.asyncio import AsyncSession

from gemini.gemini import (
    generate_event_announcement,
    summarize_service_requests,
)
from models.event_announcement import EventAnnouncement
from models.event_service import EventService
from models.mobile_event import MobileEvent
from models.service import Service
from models.service_availability import ServiceAvailability
from services.availability_scheduler import (
    MINIMUM_SCHEDULE_DELAY_DAYS,
    find_common_availability,
    get_service_availability_ranges,
)
from services.serviceSchema import (
    ServiceAvailabilityBatchCreate,
    ServiceAvailabilityCalendarReplace,
    ServiceEventRead,
    ServiceProfileUpdate,
    ServiceRequestSummaryRead,
)
from services.service_repository import ServiceRepository
from shared.schemas.schema import CitizenRequestRead, MobileEventRead

logger = logging.getLogger(__name__)

logger = logging.getLogger(__name__)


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
        rows = await ServiceRepository.get_events(db, service.service_id)
        return [
            ServiceService._service_event_read(event, confirmation_status)
            for event, confirmation_status in rows
        ]

    @staticmethod
    async def get_requests(
        db: AsyncSession,
        user_id: UUID,
        district: str | None = None,
    ):
        service = await ServiceService._get_service(db, user_id)
        return [
            {
                **CitizenRequestRead.model_validate(request).model_dump(),
                "citizen_name": citizen_name,
                "citizen_location": location,
                "citizen_district": citizen_district,
            }
            for request, citizen_name, location, citizen_district
            in await ServiceRepository.get_requests(
                db, service.service_id, district
            )
        ]

    @staticmethod
    async def update_request_status(
        db: AsyncSession,
        user_id: UUID,
        request_id: UUID,
        request_status: str,
    ):
        service = await ServiceService._get_service(db, user_id)
        request = await ServiceRepository.update_request_status(
            db, service.service_id, request_id, request_status
        )
        if request is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Citizen request not found",
            )
        return CitizenRequestRead.model_validate(request)

    @staticmethod
    def _service_event_read(
        event: MobileEvent,
        confirmation_status: str
    ) -> ServiceEventRead:
        event_data = MobileEventRead.model_validate(event).model_dump()
        return ServiceEventRead(
            **event_data,
            service_confirmation_status=confirmation_status,
            availability_search_after=event.availability_search_after
        )

    @staticmethod
    async def summarize_requests(
        db: AsyncSession,
        user_id: UUID,
        district: str | None = None,
    ) -> ServiceRequestSummaryRead:
        service = await ServiceService._get_service(db, user_id)
        request_rows = await ServiceRepository.get_requests(
            db, service.service_id, district
        )
        requests = [request for request, _, _, _ in request_rows]
        language_counts = {
            "English": 0,
            "Sinhala": 0,
            "Tamil": 0,
            "Other": 0,
        }
        language_names = {
            "en": "English",
            "english": "English",
            "si": "Sinhala",
            "sinhala": "Sinhala",
            "ta": "Tamil",
            "tamil": "Tamil",
        }
        for request in requests:
            language = (
                request.input_language.strip()
                .lower()
                .replace("_", "-")
                .split("-", 1)[0]
            )
            language_counts[language_names.get(language, "Other")] += 1

        if not requests:
            return ServiceRequestSummaryRead(
                total_requests=0,
                language_counts=language_counts,
                overview="No citizen requests have been received yet.",
                top_request_topics=[]
            )

        try:
            summary = await summarize_service_requests(
                service.service_name,
                [
                    {
                        "language": request.input_language,
                        "request": request.request_text,
                    }
                    for request in requests
                ]
            )
        except Exception as exc:
            logger.exception(
                f"Something went wrong with the AI summary request. Please try again later."
                    
            )
            if isinstance(exc, APIError):
                if exc.code in {401, 403}:
                    detail = (
                        f"Something went wrong with the AI summary request. Please try again later."
                                           
                    )
                elif exc.code == 429:
                    detail = (
                         f"Something went wrong with the AI summary request. Please try again later."
                                            
                    )
                elif exc.code == 404:
                    detail = (
                        f"Something went wrong with the AI summary request. Please try again later."
                    )
                    
                else:
                    detail = (
                        f"Something went wrong with the AI summary request. Please try again later."
                    )
            else:
                detail = (
                    "Gemini could not complete the summary request. "
                    "Inspect the backend logs."
                )
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=detail
            ) from exc

        return ServiceRequestSummaryRead(
            total_requests=len(requests),
            language_counts=language_counts,
            overview=summary.overview,
            top_request_topics=summary.top_request_topics
        )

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

        mobile_event, confirmation_status = event
        return ServiceService._service_event_read(
            mobile_event, confirmation_status
        )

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

        if (
            event.status != "draft"
            or event.scheduling_status != "awaiting_service_confirmation"
            or event.start_datetime is None
            or datetime.now(timezone.utc) < event.submission_deadline
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Event is not accepting date responses"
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

        announcements = await ServiceService._prepare_publication(
            db, event, assignments, now
        )

        await ServiceRepository.commit_event_workflow(
            db, event, assignments, announcements
        )
        return None

    @staticmethod
    async def _build_citizen_announcements(
        db: AsyncSession,
        event: MobileEvent,
        now: datetime,
        announcement_type: str,
    ) -> list[EventAnnouncement]:
        if not event.target_district:
            return []

        citizens = await ServiceRepository.get_citizens_in_location(
            db, event.target_district, event.target_location
        )
        announcements = []
        language_content: dict[str, str] = {}

        for citizen_id, preferred_language in citizens:
            language_code, language_name = (
                ServiceService._announcement_language(preferred_language)
            )
            if language_code not in language_content:
                if announcement_type == "event_created":
                    language_content[language_code] = (
                        ServiceService._fallback_event_announcement(
                            event,
                            announcement_type,
                            language_code,
                        )
                    )
                else:
                    try:
                        content = await generate_event_announcement(
                            event_details={
                                "announcement_stage": announcement_type,
                                "event_name": event.event_name,
                                "target_location": event.target_location,
                                "target_district": event.target_district,
                                "venue": event.venue,
                                "submission_deadline": event.submission_deadline,
                                "start_datetime": event.start_datetime,
                                "end_datetime": event.end_datetime
                            },
                            language=language_name
                        )
                        language_content[language_code] = content.content
                    except Exception as exc:
                        logger.warning(
                            "Gemini announcement fallback used for event %s in %s",
                            event.event_id,
                            language_code,
                            exc_info=exc,
                        )
                        language_content[language_code] = (
                            ServiceService._fallback_event_announcement(
                                event,
                                announcement_type,
                                language_code,
                            )
                        )

            announcements.append(
                EventAnnouncement(
                    event_id=event.event_id,
                    citizen_id=citizen_id,
                    announcement_type=announcement_type,
                    language=language_code,
                    content=language_content[language_code],
                    status="published",
                    published_at=now
                )
            )

        return announcements

    @staticmethod
    def _fallback_event_announcement(
        event: MobileEvent,
        announcement_type: str,
        language_code: str,
    ) -> str:
        deadline = ServiceService._format_sri_lanka_datetime(
            event.submission_deadline
        )

        if announcement_type == "event_confirmed":
            start = ServiceService._format_sri_lanka_datetime(
                event.start_datetime
            )
            end = ServiceService._format_sri_lanka_datetime(
                event.end_datetime
            )
            venue = event.venue or event.target_location

            if language_code == "si":
                schedule = f"{start} සිට {end}" if end else start
                return (
                    f"{event.event_name} තහවුරු කරන ලදී. ස්ථානය: {venue}, "
                    f"{event.target_district}. දිනය සහ වේලාව: {schedule}."
                )
            if language_code == "ta":
                schedule = f"{start} முதல் {end}" if end else start
                return (
                    f"{event.event_name} உறுதிப்படுத்தப்பட்டது. இடம்: {venue}, "
                    f"{event.target_district}. தேதி மற்றும் நேரம்: {schedule}."
                )
            schedule = f"{start} to {end}" if end else start
            return (
                f"{event.event_name} is confirmed. Venue: {venue}, "
                f"{event.target_district}. Date and time: {schedule}."
            )

        if language_code == "si":
            return (
                f"ඔබේ {event.target_location}, {event.target_district} ප්‍රදේශය සඳහා "
                f"රජයේ ජංගම සේවා වැඩසටහනක් නිර්මාණය කර ඇත. කරුණාකර ඔබගේ ඉල්ලීම් "
                f"ඉදිරිපත් කරන්න. ඉල්ලීම් ඉදිරිපත් කිරීමේ අවසන් දිනය සහ වේලාව: "
                f"{deadline}."
            )
        if language_code == "ta":
            return (
                f"உங்கள் {event.target_location}, {event.target_district} "
                f"பகுதிக்காக அரச நடமாடும் சேவை நிகழ்வு உருவாக்கப்பட்டுள்ளது. "
                f"தயவுசெய்து உங்கள் கோரிக்கைகளைச் சமர்ப்பிக்கவும். "
                f"கோரிக்கைகளைச் சமர்ப்பிப்பதற்கான கடைசி தேதி மற்றும் நேரம்: "
                f"{deadline}."
            )
        return (
            f"A Government Mobile Service event has been created for your "
            f"location in {event.target_location}, {event.target_district}. "
            f"Please submit your requests. The submission deadline is "
            f"{deadline}."
        )

    @staticmethod
    def _format_sri_lanka_datetime(value: datetime | None) -> str:
        if value is None:
            return "Not specified"
        try:
            return value.astimezone(ZoneInfo("Asia/Colombo")).strftime(
                "%Y-%m-%d %H:%M"
            )
        except (TypeError, ValueError):
            return str(value)

    @staticmethod
    async def _prepare_publication(
        db: AsyncSession,
        event: MobileEvent,
        assignments: list[EventService],
        now: datetime
    ) -> list[EventAnnouncement] | None:
        if (
            event.status != "draft"
            or event.start_datetime is None
            or datetime.now(timezone.utc) < event.submission_deadline
            or not assignments
            or not all(
                item.confirmation_status == "accepted"
                for item in assignments
            )
        ):
            return None

        announcements = await ServiceService._build_citizen_announcements(
            db, event, now, "event_confirmed"
        )
        event.status = "published"
        event.scheduling_status = "confirmed"
        return announcements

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

        return supported_languages.get(normalized, ("en", "English"))

    @staticmethod
    async def _reschedule_rejected_event(
        db: AsyncSession,
        event: MobileEvent,
        assignments: list[EventService],
        now: datetime
    ):
        minimum_start = event.submission_deadline + timedelta(
            days=MINIMUM_SCHEDULE_DELAY_DAYS
        )
        rejected_start = event.start_datetime
        if rejected_start is None:
            event.availability_search_after = max(
                event.availability_search_after or minimum_start,
                minimum_start,
            )
            event.scheduling_status = "awaiting_availability"
            for item in assignments:
                item.confirmation_status = "awaiting_schedule"
                item.invited_at = None
                item.responded_at = None
            await ServiceRepository.commit_event_workflow(
                db, event, assignments
            )
            return

        next_day = rejected_start.replace(
            hour=0,
            minute=0,
            second=0,
            microsecond=0
        ) + timedelta(days=1)
        not_before = max(next_day, minimum_start)
        service_ids = [item.service_id for item in assignments]
        ranges_by_service = await get_service_availability_ranges(
            db, service_ids
        )
        slot = find_common_availability(ranges_by_service, not_before)

        if slot is None:
            event.start_datetime = None
            event.end_datetime = None
            event.availability_search_after = next_day
            event.scheduling_status = "awaiting_availability"
            for item in assignments:
                item.confirmation_status = "awaiting_schedule"
                item.invited_at = None
                item.responded_at = None
        else:
            event.start_datetime, event.end_datetime = slot
            event.availability_search_after = None
            event.scheduling_status = "awaiting_service_confirmation"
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
                availability_status=slot.availability_status
            )
            for slot in data.availability
        ]

        return await ServiceRepository.create_availability(
            db, availability
        )

    @staticmethod
    async def replace_availability_calendar(
        db: AsyncSession,
        user_id: UUID,
        data: ServiceAvailabilityCalendarReplace
    ):
        service = await ServiceService._get_service(db, user_id)
        availability = [
            ServiceAvailability(
                service_id=service.service_id,
                start_datetime=slot.start_datetime,
                end_datetime=slot.end_datetime,
                availability_status=slot.availability_status
            )
            for slot in data.availability
        ]
        return await ServiceRepository.replace_availability_calendar(
            db, service.service_id, availability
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
