from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from models.event_announcement import EventAnnouncement
from models.event_service import EventService
from models.mobile_event import MobileEvent
from models.service import Service
from models.service_availability import ServiceAvailability
from models.citizen_request import CitizenRequest
from models.user import User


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
    async def update_service(db: AsyncSession, service: Service, fields: dict):
        try:
            for field, value in fields.items():
                setattr(service, field, value)
            await db.commit()
            await db.refresh(service)
            return service
        except SQLAlchemyError:
            await db.rollback()
            raise

    @staticmethod
    async def get_events(
        db: AsyncSession,
        service_id: UUID
    ):
        result = await db.execute(
            select(MobileEvent, EventService.confirmation_status)
            .join(
                EventService,
                EventService.event_id == MobileEvent.event_id
            )
            .where(EventService.service_id == service_id)
            .order_by(MobileEvent.created_at.desc())
        )

        return result.all()

    @staticmethod
    async def get_event(
        db: AsyncSession,
        service_id: UUID,
        event_id: UUID
    ):
        result = await db.execute(
            select(MobileEvent, EventService.confirmation_status)
            .join(
                EventService,
                EventService.event_id == MobileEvent.event_id
            )
            .where(
                EventService.service_id == service_id,
                MobileEvent.event_id == event_id
            )
        )

        return result.one_or_none()

    @staticmethod
    async def get_requests(
        db: AsyncSession,
        service_id: UUID,
        district: str | None = None,
    ):
        query = (
            select(
                CitizenRequest,
                User.full_name,
                User.location,
                User.district,
            )
            .join(User, User.id == CitizenRequest.citizen_id)
            .where(CitizenRequest.assigned_service_id == service_id)
        )
        if district:
            query = query.where(User.district == district)
        result = await db.execute(
            query.order_by(CitizenRequest.submitted_at.desc())
        )

        return result.all()

    @staticmethod
    async def update_request_status(
        db: AsyncSession,
        service_id: UUID,
        request_id: UUID,
        request_status: str,
    ):
        result = await db.execute(
            select(CitizenRequest)
            .where(
                CitizenRequest.request_id == request_id,
                CitizenRequest.assigned_service_id == service_id,
            )
            .with_for_update()
        )
        request = result.scalar_one_or_none()
        if request is None:
            return None

        try:
            request.status = request_status
            request.completed_at = (
                datetime.now(timezone.utc)
                if request_status == "completed"
                else None
            )
            await db.commit()
            await db.refresh(request)
            return request
        except SQLAlchemyError:
            await db.rollback()
            raise

    @staticmethod
    async def get_citizens_in_location(
        db: AsyncSession,
        district: str,
        location: str,
    ):
        result = await db.execute(
            select(User.id, User.preferred_language)
            .where(
                User.role == "citizen",
                User.district == district,
                User.location == location,
            )
        )
        return result.all()

    @staticmethod
    async def sync_event_services_from_requests(
        db: AsyncSession,
        event: MobileEvent,
    ):
        if not event.target_district:
            return

        request_result = await db.execute(
            select(CitizenRequest.assigned_service_id, CitizenRequest.input_language)
            .join(User, User.id == CitizenRequest.citizen_id)
            .where(
                User.location == event.target_location,
                User.district == event.target_district,
                CitizenRequest.submitted_at <= event.submission_deadline,
                CitizenRequest.assigned_service_id.is_not(None),
            )
        )
        demand_by_service = {}
        for service_id, language in request_result.all():
            demand = demand_by_service.setdefault(
                service_id,
                {"count": 0, "sinhala": False, "tamil": False},
            )
            demand["count"] += 1
            normalized_language = (language or "").strip().lower().split("-", 1)[0]
            demand["sinhala"] |= normalized_language in {"si", "sinhala"}
            demand["tamil"] |= normalized_language in {"ta", "tamil"}

        existing_result = await db.execute(
            select(EventService).where(EventService.event_id == event.event_id)
        )
        for assignment in existing_result.scalars().all():
            if assignment.service_id not in demand_by_service:
                await db.delete(assignment)

        now = datetime.now(timezone.utc)
        for service_id, demand in demand_by_service.items():
            event_service = insert(EventService).values(
                event_id=event.event_id,
                service_id=service_id,
                expected_request_count=demand["count"],
                required_staff_count=4,
                sinhala_officer_required=demand["sinhala"],
                tamil_officer_required=demand["tamil"],
                confirmation_status="awaiting_schedule",
                invited_at=now,
            )
            statement = event_service.on_conflict_do_update(
                index_elements=[EventService.event_id, EventService.service_id],
                set_={
                    "expected_request_count": event_service.excluded.expected_request_count,
                    "sinhala_officer_required": event_service.excluded.sinhala_officer_required,
                    "tamil_officer_required": event_service.excluded.tamil_officer_required,
                },
            )
            await db.execute(statement)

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
    async def get_event_for_update(
        db: AsyncSession,
        event_id: UUID
    ):
        result = await db.execute(
            select(MobileEvent)
            .where(MobileEvent.event_id == event_id)
            .with_for_update()
        )

        return result.scalar_one_or_none()

    @staticmethod
    async def get_event_assignments(
        db: AsyncSession,
        event_id: UUID
    ):
        result = await db.execute(
            select(EventService)
            .where(EventService.event_id == event_id)
            .with_for_update()
        )

        return result.scalars().all()

    @staticmethod
    async def get_event_citizens(
        db: AsyncSession,
        event_id: UUID
    ):
        result = await db.execute(
            select(MobileEvent).where(MobileEvent.event_id == event_id)
        )
        event = result.scalar_one_or_none()
        if not event or not event.target_district:
            return []
        return await ServiceRepository.get_citizens_in_location(
            db, event.target_district, event.target_location
        )

    @staticmethod
    async def commit_event_workflow(
        db: AsyncSession,
        event: MobileEvent,
        assignments: list[EventService],
        announcements: list[EventAnnouncement] | None = None
    ):
        try:
            db.add(event)
            db.add_all(assignments)
            if announcements:
                db.add_all(announcements)
            await db.commit()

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
                EventAnnouncement.status == "published",
                EventAnnouncement.citizen_id.is_(None)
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
                EventAnnouncement.status == "published",
                EventAnnouncement.citizen_id.is_(None)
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

    @staticmethod
    async def replace_availability_calendar(
        db: AsyncSession,
        service_id: UUID,
        availability: list[ServiceAvailability]
    ):
        first = min(record.start_datetime for record in availability)
        month_start = first.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        if month_start.month == 12:
            next_month = month_start.replace(year=month_start.year + 1, month=1)
        else:
            next_month = month_start.replace(month=month_start.month + 1)

        try:
            await db.execute(
                delete(ServiceAvailability).where(
                    ServiceAvailability.service_id == service_id,
                    ServiceAvailability.start_datetime >= month_start,
                    ServiceAvailability.start_datetime < next_month,
                )
            )
            db.add_all(availability)
            await db.commit()

            for record in availability:
                await db.refresh(record)

            return availability
        except SQLAlchemyError:
            await db.rollback()
            raise
