from datetime import datetime, timezone
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from admin.adminSchema import MobileEventCreate
from admin.admin_repository import AdminRepository
from citizen.feedback_service import CitizenFeedbackService
from models.citizen_request import CitizenRequest
from models.mobile_event import MobileEvent
from services.service_repository import ServiceRepository
from services.service_service import ServiceService


class AdminService:

    @staticmethod
    async def create_mobile_event(
        db: AsyncSession,
        created_by_user_id: UUID,
        data: MobileEventCreate
    ):
        event = MobileEvent(
            created_by_user_id=created_by_user_id,
            status="draft",
            scheduling_status="collecting_requests",
            **data.model_dump()
        )

        try:
            db.add(event)
            await db.flush()

            now = datetime.now(timezone.utc)
            await ServiceRepository.sync_event_services_from_requests(db, event)
            db.add_all(
                await ServiceService._build_citizen_announcements(
                    db, event, now, "event_created"
                )
            )
            await db.commit()
            await db.refresh(event)
            return event
        except Exception:
            await db.rollback()
            raise

    @staticmethod
    async def get_events(db: AsyncSession):
        return await AdminRepository.get_events(db)

    @staticmethod
    async def get_service_summaries(db: AsyncSession):
        return await AdminRepository.get_service_summaries(db)

    @staticmethod
    async def get_event(db: AsyncSession, event_id: UUID):
        event = await AdminRepository.get_event(db, event_id)

        if not event:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Event not found"
            )

        return event

    @staticmethod
    async def delete_event(db: AsyncSession, event_id: UUID):
        try:
            event = await AdminRepository.get_event_for_update(db, event_id)
            if not event:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Event not found"
                )
            if event.status != "draft":
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Only unpublished events can be deleted"
                )
            await db.delete(event)
            await db.commit()
        except HTTPException:
            await db.rollback()
            raise
        except Exception:
            await db.rollback()
            raise

    @staticmethod
    async def get_requests(db: AsyncSession):
        return await AdminRepository.get_requests(db)

    @staticmethod
    async def get_feedback(db: AsyncSession):
        return await CitizenFeedbackService.get_all(db)

    @staticmethod
    async def get_request(
        db: AsyncSession,
        request_id: UUID
    ) -> CitizenRequest:
        request = await AdminRepository.get_request(db, request_id)

        if not request:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Request not found"
            )

        return request

    @staticmethod
    async def get_all_availability(db: AsyncSession):
        rows = await AdminRepository.get_all_availability(db)
        return [
            {
                "availability_id": availability.availability_id,
                "service_id": availability.service_id,
                "service_name": service_name,
                "start_datetime": availability.start_datetime,
                "end_datetime": availability.end_datetime,
                "availability_status": availability.availability_status
            }
            for availability, service_name in rows
        ]

    @staticmethod
    async def get_event_availability(
        db: AsyncSession,
        event_id: UUID
    ):
        event = await AdminRepository.get_event(db, event_id)

        if not event:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Event not found"
            )

        rows = await AdminRepository.get_event_availability(db, event_id)
        return [
            {
                "availability_id": availability.availability_id,
                "service_id": availability.service_id,
                "service_name": service_name,
                "start_datetime": availability.start_datetime,
                "end_datetime": availability.end_datetime,
                "availability_status": availability.availability_status
            }
            for availability, service_name in rows
        ]
