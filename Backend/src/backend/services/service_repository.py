from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models.event_announcement import EventAnnouncement
from models.event_service import EventService
from models.mobile_event import MobileEvent
from models.service import Service
from models.service_availability import ServiceAvailability


class ServiceRepository:

    @staticmethod
    async def get_service_by_user_id(
        db: AsyncSession,
        user_id: UUID
    ):
        result = await db.execute(
            select(Service).where(Service.user_id == user_id)
        )

        return result.scalar_one_or_none()

    @staticmethod
    async def get_events(
        db: AsyncSession,
        service_id: UUID
    ):
        result = await db.execute(
            select(MobileEvent)
            .join(
                EventService,
                EventService.event_id == MobileEvent.event_id
            )
            .where(EventService.service_id == service_id)
            .order_by(MobileEvent.created_at.desc())
        )

        return result.scalars().all()

    @staticmethod
    async def get_event(
        db: AsyncSession,
        service_id: UUID,
        event_id: UUID
    ):
        result = await db.execute(
            select(MobileEvent)
            .join(
                EventService,
                EventService.event_id == MobileEvent.event_id
            )
            .where(
                EventService.service_id == service_id,
                MobileEvent.event_id == event_id
            )
        )

        return result.scalar_one_or_none()

    @staticmethod
    async def get_event_assignment(
        db: AsyncSession,
        service_id: UUID,
        event_id: UUID
    ):
        result = await db.execute(
            select(EventService).where(
                EventService.service_id == service_id,
                EventService.event_id == event_id
            )
        )

        return result.scalar_one_or_none()

    @staticmethod
    async def update_event_response(
        db: AsyncSession,
        assignment: EventService,
        response: str
    ):
        try:
            assignment.confirmation_status = response
            assignment.responded_at = datetime.now(timezone.utc)
            await db.commit()
            await db.refresh(assignment)

            return assignment

        except Exception:
            await db.rollback()
            raise

    @staticmethod
    async def get_announcements(
        db: AsyncSession,
        service_id: UUID
    ):
        result = await db.execute(
            select(EventAnnouncement)
            .join(
                EventService,
                EventService.event_id == EventAnnouncement.event_id
            )
            .where(
                EventService.service_id == service_id,
                EventAnnouncement.status == "published"
            )
            .order_by(EventAnnouncement.created_at.desc())
        )

        return result.scalars().all()

    @staticmethod
    async def get_announcement(
        db: AsyncSession,
        service_id: UUID,
        announcement_id: UUID
    ):
        result = await db.execute(
            select(EventAnnouncement)
            .join(
                EventService,
                EventService.event_id == EventAnnouncement.event_id
            )
            .where(
                EventService.service_id == service_id,
                EventAnnouncement.announcement_id == announcement_id,
                EventAnnouncement.status == "published"
            )
        )

        return result.scalar_one_or_none()

    @staticmethod
    async def get_availability(
        db: AsyncSession,
        service_id: UUID
    ):
        result = await db.execute(
            select(ServiceAvailability)
            .where(ServiceAvailability.service_id == service_id)
            .order_by(ServiceAvailability.start_datetime)
        )

        return result.scalars().all()

    @staticmethod
    async def create_availability(
        db: AsyncSession,
        availability: list[ServiceAvailability]
    ):
        try:
            db.add_all(availability)
            await db.commit()

            for record in availability:
                await db.refresh(record)

            return availability

        except Exception:
            await db.rollback()
            raise
