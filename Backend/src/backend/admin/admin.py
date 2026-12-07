from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from admin.adminSchema import (
    AdminServiceSummaryRead,
    AdminAnnouncementRead,
    AdminAvailabilityRead,
    AnnouncementCreate,
    MobileEventCreate,
)
from admin.admin_service import AdminService
from citizen.citizenSchema import CitizenFeedbackRead
from database.database import get_db
from models.user import User
from shared.schemas.schema import CitizenRequestRead, MobileEventRead
from shared.user.dependencies import require_roles
from shared.user.enum import UserRole

admin_router = APIRouter(
    prefix="/api/admin",
    tags=["admin"]
)


@admin_router.post(
    "/events",
    response_model=MobileEventRead,
    status_code=status.HTTP_201_CREATED
)
async def create_mobile_event(
    data: MobileEventCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.ADMIN))
):
    return await AdminService.create_mobile_event(
        db=db,
        created_by_user_id=user.id,
        data=data
    )


@admin_router.get(
    "/events",
    response_model=list[MobileEventRead]
)
async def get_events(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.ADMIN))
):
    return await AdminService.get_events(db)


@admin_router.get(
    "/services",
    response_model=list[AdminServiceSummaryRead]
)
async def get_service_summaries(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.ADMIN))
):
    return await AdminService.get_service_summaries(db)


@admin_router.get(
    "/events/{event_id}",
    response_model=MobileEventRead
)
async def get_event(
    event_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.ADMIN))
):
    return await AdminService.get_event(db, event_id)


@admin_router.get(
    "/requests",
    response_model=list[CitizenRequestRead]
)
async def get_requests(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.ADMIN))
):
    return await AdminService.get_requests(db)


@admin_router.get(
    "/feedback",
    response_model=list[CitizenFeedbackRead]
)
async def get_feedback(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.ADMIN))
):
    return await AdminService.get_feedback(db)


@admin_router.get(
    "/requests/{request_id}",
    response_model=CitizenRequestRead
)
async def get_request(
    request_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.ADMIN))
):
    return await AdminService.get_request(db, request_id)


@admin_router.get(
    "/services/availability",
    response_model=list[AdminAvailabilityRead]
)
async def get_all_service_availability(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.ADMIN))
):
    return await AdminService.get_all_availability(db)


@admin_router.get(
    "/events/{event_id}/availability",
    response_model=list[AdminAvailabilityRead]
)
async def get_event_service_availability(
    event_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.ADMIN))
):
    return await AdminService.get_event_availability(db, event_id)


@admin_router.post(
    "/announcements",
    response_model=AdminAnnouncementRead,
    status_code=status.HTTP_201_CREATED
)
async def create_announcement(
    data: AnnouncementCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.ADMIN))
):
    return await AdminService.create_announcement(db, data)


@admin_router.post(
    "/events/{event_id}/announcements/{announcement_id}/send",
    response_model=AdminAnnouncementRead
)
async def send_announcement(
    event_id: UUID,
    announcement_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.ADMIN))
):
    return await AdminService.send_announcement(
        db, event_id, announcement_id
    )
