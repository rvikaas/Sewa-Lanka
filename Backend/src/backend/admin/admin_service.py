from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from admin.adminSchema import AnnouncementCreate, MobileEventCreate
from admin.admin_repository import AdminRepository
from admin.event_repository import EventRepository
from citizen.feedback_service import CitizenFeedbackService
from models.citizen_request import CitizenRequest
from models.event_announcement import EventAnnouncement
from models.mobile_event import MobileEvent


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
            **data.model_dump()
        )

        return await EventRepository.create(db, event)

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

    @staticmethod
    async def create_announcement(
        db: AsyncSession,
        data: AnnouncementCreate
    ):
        event = await AdminRepository.get_event(db, data.event_id)

        if not event:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Event not found"
            )

        announcement = EventAnnouncement(
            event_id=data.event_id,
            announcement_type=data.announcement_type,
            language=data.language,
            content=data.content,
            status="draft"
        )

        return await AdminRepository.create_announcement(db, announcement)

    @staticmethod
    async def send_announcement(
        db: AsyncSession,
        event_id: UUID,
        announcement_id: UUID
    ):
        event = await AdminRepository.get_event(db, event_id)

        if not event:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Event not found"
            )

        announcement = await AdminRepository.get_announcement(
            db, announcement_id, event_id
        )

        if not announcement:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Announcement not found for this event"
            )

        if announcement.status != "draft":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Only draft announcements can be sent"
            )

        has_assigned_services = (
            await AdminRepository.event_has_assigned_services(db, event_id)
        )

        if not has_assigned_services:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Event has no assigned services"
            )

        return await AdminRepository.publish_announcement(db, announcement)
