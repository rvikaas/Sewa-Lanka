from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models.citizen_request import CitizenRequest
from models.event_announcement import EventAnnouncement
from models.event_service import EventService
from models.mobile_event import MobileEvent
from models.service import Service
from models.service_availability import ServiceAvailability


class AdminRepository:

    @staticmethod
    async def get_events(db: AsyncSession):
        result = await db.execute(
            select(MobileEvent).order_by(MobileEvent.created_at.desc())
        )

        return result.scalars().all()

    @staticmethod
    async def get_event(db: AsyncSession, event_id: UUID):
        result = await db.execute(
            select(MobileEvent).where(MobileEvent.event_id == event_id)
        )

        return result.scalar_one_or_none()

    @staticmethod
    async def get_requests(db: AsyncSession):
        result = await db.execute(
            select(CitizenRequest).order_by(
                CitizenRequest.submitted_at.desc()
            )
        )

        return result.scalars().all()

    @staticmethod
    async def get_request(db: AsyncSession, request_id: UUID):
        result = await db.execute(
            select(CitizenRequest).where(
                CitizenRequest.request_id == request_id
            )
        )

        return result.scalar_one_or_none()

    @staticmethod
    async def get_all_availability(db: AsyncSession):
        result = await db.execute(
            select(ServiceAvailability, Service.service_name)
            .join(Service, Service.service_id == ServiceAvailability.service_id)
            .order_by(Service.service_name, ServiceAvailability.start_datetime)
        )

        return result.all()

    @staticmethod
    async def get_service_summaries(db: AsyncSession):
        result = await db.execute(
            select(
                Service.service_id,
                Service.service_name,
                Service.is_active,
                EventService.event_id,
            )
            .outerjoin(
                EventService,
                EventService.service_id == Service.service_id,
            )
            .order_by(Service.service_name)
        )

        services = {}
        for service_id, service_name, is_active, event_id in result.all():
            service = services.setdefault(
                service_id,
                {
                    "service_id": service_id,
                    "service_name": service_name,
                    "is_active": is_active,
                    "event_ids": [],
                },
            )
            if event_id is not None:
                service["event_ids"].append(event_id)

        return list(services.values())

    @staticmethod
    async def get_event_availability(
        db: AsyncSession,
        event_id: UUID
    ):
        result = await db.execute(
            select(ServiceAvailability, Service.service_name)
            .join(Service, Service.service_id == ServiceAvailability.service_id)
            .join(
                EventService,
                EventService.service_id == ServiceAvailability.service_id
            )
            .where(EventService.event_id == event_id)
            .order_by(Service.service_name, ServiceAvailability.start_datetime)
        )

        return result.all()

    @staticmethod
    async def create_announcement(
        db: AsyncSession,
        announcement: EventAnnouncement
    ):
        try:
            db.add(announcement)
            await db.commit()
            await db.refresh(announcement)

            return announcement

        except Exception:
            await db.rollback()
            raise

    @staticmethod
    async def get_announcement(
        db: AsyncSession,
        announcement_id: UUID,
        event_id: UUID
    ):
        result = await db.execute(
            select(EventAnnouncement).where(
                EventAnnouncement.announcement_id == announcement_id,
                EventAnnouncement.event_id == event_id
            )
        )

        return result.scalar_one_or_none()

    @staticmethod
    async def event_has_assigned_services(
        db: AsyncSession,
        event_id: UUID
    ):
        result = await db.execute(
            select(EventService.service_id)
            .where(EventService.event_id == event_id)
            .limit(1)
        )

        return result.scalar_one_or_none() is not None

    @staticmethod
    async def publish_announcement(
        db: AsyncSession,
        announcement: EventAnnouncement
    ):
        try:
            announcement.status = "published"
            announcement.published_at = datetime.now(timezone.utc)
            await db.commit()
            await db.refresh(announcement)

            return announcement

        except Exception:
            await db.rollback()
            raise
