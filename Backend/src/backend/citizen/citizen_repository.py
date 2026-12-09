from datetime import datetime, timezone
from sqlalchemy.dialects.postgresql import insert
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models.event_service import EventService
from models.event_announcement import EventAnnouncement
from models.mobile_event import MobileEvent
from models.service import Service
from models.citizen_request import CitizenRequest
from models.user import User


class CitizenRequestRepository:

    @staticmethod
    async def get_announcements_by_citizen(
        db: AsyncSession,
        citizen_id: UUID
    ):
        result = await db.execute(
            select(EventAnnouncement)
            .where(
                EventAnnouncement.citizen_id == citizen_id,
                EventAnnouncement.status == "published"
            )
            .order_by(EventAnnouncement.published_at.desc())
        )

        return result.scalars().all()

    @staticmethod
    async def get_announcement_by_id(
        db: AsyncSession,
        citizen_id: UUID,
        announcement_id: UUID
    ):
        result = await db.execute(
            select(EventAnnouncement)
            .where(
                EventAnnouncement.announcement_id == announcement_id,
                EventAnnouncement.citizen_id == citizen_id,
                EventAnnouncement.status == "published"
            )
            .with_for_update()
        )
        return result.scalar_one_or_none()

    @staticmethod
    async def save_announcement_read_state(
        db: AsyncSession,
        announcement: EventAnnouncement
    ):
        try:
            await db.commit()
            await db.refresh(announcement)
            return announcement
        except Exception:
            await db.rollback()
            raise

    @staticmethod
    async def event_exists(
        db: AsyncSession,
        event_id: UUID
    ):
        result = await db.execute(
            select(MobileEvent.event_id).where(
                MobileEvent.event_id == event_id
            )
        )

        return result.scalar_one_or_none() is not None

    @staticmethod
    async def get_event(
        db: AsyncSession,
        event_id: UUID,
        for_update: bool = False
    ):
        query = select(MobileEvent).where(
            MobileEvent.event_id == event_id
        )

        if for_update:
            query = query.with_for_update()

        result = await db.execute(query)
        return result.scalar_one_or_none()

    @staticmethod
    async def get_all_services(db: AsyncSession):
        result = await db.execute(
            select(Service)
        )

        return result.scalars().all()

    @staticmethod
    async def get_requests_by_citizen(
        db: AsyncSession,
        citizen_id: UUID
    ):
        result = await db.execute(
            select(
                CitizenRequest,
                User.full_name,
                User.location,
                User.district,
                Service.service_name,
            )
            .join(User, User.id == CitizenRequest.citizen_id)
            .outerjoin(Service, Service.service_id == CitizenRequest.assigned_service_id)
            .where(CitizenRequest.citizen_id == citizen_id)
            .order_by(CitizenRequest.submitted_at.desc())
        )

        return result.all()

    @staticmethod
    async def get_by_id(
        db: AsyncSession,
        citizen_id: UUID,
        request_id: UUID
    ):
        result = await db.execute(
            select(CitizenRequest).where(
                CitizenRequest.citizen_id == citizen_id,
                CitizenRequest.request_id == request_id
            )
        )

        return result.scalar_one_or_none()

    @staticmethod
    async def create(
        db: AsyncSession,
        request: CitizenRequest
    ):
        try:
            db.add(request)
            await db.commit()
            await db.refresh(request)

            return request

        except Exception:
            await db.rollback()
            raise

    @staticmethod
    async def create_request_and_update_event_services(
        db: AsyncSession,
        request: CitizenRequest
    ):
        user_result = await db.execute(
            select(User).where(User.id == request.citizen_id)
        )
        user = user_result.scalar_one()

        language = (
            request.input_language.strip()
            .lower()
            .replace("_", "-")
            .split("-", 1)[0]
        )
        sinhala_required = language in {"si", "sinhala"}
        tamil_required = language in {"ta", "tamil"}

        try:
            db.add(request)
            await db.flush()
            await db.refresh(request, ["submitted_at"])

            if user.location and user.district:
                matching_events = await db.execute(
                    select(MobileEvent)
                    .where(
                        MobileEvent.target_location == user.location,
                        MobileEvent.target_district == user.district,
                        MobileEvent.submission_deadline >= request.submitted_at,
                        MobileEvent.status == "draft",
                        MobileEvent.scheduling_status == "collecting_requests",
                    )
                    .with_for_update()
                )
                for event in matching_events.scalars().all():
                    event_service = insert(EventService).values(
                        event_id=event.event_id,
                        service_id=request.assigned_service_id,
                        expected_request_count=1,
                        required_staff_count=4,
                        sinhala_officer_required=sinhala_required,
                        tamil_officer_required=tamil_required,
                        confirmation_status="awaiting_schedule",
                        invited_at=datetime.now(timezone.utc),
                    )
                    statement = event_service.on_conflict_do_update(
                        index_elements=[
                            EventService.event_id,
                            EventService.service_id,
                        ],
                        set_={
                            "expected_request_count":
                                EventService.expected_request_count + 1,
                            "sinhala_officer_required": (
                                EventService.sinhala_officer_required
                                | event_service.excluded.sinhala_officer_required
                            ),
                            "tamil_officer_required": (
                                EventService.tamil_officer_required
                                | event_service.excluded.tamil_officer_required
                            ),
                        },
                    )
                    await db.execute(statement)

            await db.commit()
            await db.refresh(request)

            return request

        except Exception:
            await db.rollback()
            raise

    @staticmethod
    async def delete(
        db: AsyncSession,
        request: CitizenRequest
    ):
        try:
            await db.delete(request)
            await db.commit()

        except Exception:
            await db.rollback()
            raise
