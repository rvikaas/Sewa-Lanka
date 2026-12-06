from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from models.service_availability import ServiceAvailability
from models.service import Service
from services.serviceSchema import ServiceAvailabilityBatchCreate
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
    async def respond_to_event(
        db: AsyncSession,
        user_id: UUID,
        event_id: UUID,
        response: str
    ):
        service = await ServiceService._get_service(db, user_id)
        assignment = await ServiceRepository.get_event_assignment(
            db, service.service_id, event_id
        )

        if not assignment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Assigned event not found"
            )

        if assignment.confirmation_status != "pending":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Event assignment has already been answered"
            )

        return await ServiceRepository.update_event_response(
            db, assignment, response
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
