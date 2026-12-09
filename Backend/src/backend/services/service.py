from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from database.database import get_db
from models.user import User
from services.serviceSchema import (
    ServiceAvailabilityBatchCreate,
    ServiceAvailabilityCalendarReplace,
    ServiceAnnouncementRead,
    ServiceAvailabilityRead,
    ServiceEventRead,
    ServiceProfileRead,
    ServiceProfileUpdate,
    ServiceRequestStatusUpdate,
    ServiceRequestSummaryRead,
)
from services.service_service import ServiceService
from shared.schemas.schema import CitizenRequestRead
from shared.user.dependencies import require_roles
from shared.user.enum import UserRole

service_router = APIRouter(
    prefix="/api/service",
    tags=["service"]
)


@service_router.get(
    "/events",
    response_model=list[ServiceEventRead]
)
async def get_events(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.SERVICE_OFFICER))
):
    return await ServiceService.get_events(db, user.id)


@service_router.get(
    "/requests",
    response_model=list[CitizenRequestRead]
)
async def get_requests(
    district: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.SERVICE_OFFICER))
):
    return await ServiceService.get_requests(db, user.id, district)


@service_router.patch(
    "/requests/{request_id}/status",
    response_model=CitizenRequestRead,
)
async def update_request_status(
    request_id: UUID,
    data: ServiceRequestStatusUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.SERVICE_OFFICER)),
):
    return await ServiceService.update_request_status(
        db, user.id, request_id, data.status
    )


@service_router.post(
    "/requests/summary",
    response_model=ServiceRequestSummaryRead
)
async def summarize_requests(
    district: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.SERVICE_OFFICER))
):
    return await ServiceService.summarize_requests(db, user.id, district)


@service_router.get(
    "/events/{event_id}",
    response_model=ServiceEventRead
)
async def get_event(
    event_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.SERVICE_OFFICER))
):
    return await ServiceService.get_event(db, user.id, event_id)


@service_router.patch(
    "/profile",
    response_model=ServiceProfileRead
)
async def update_profile(
    data: ServiceProfileUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.SERVICE_OFFICER))
):
    return await ServiceService.update_profile(db, user.id, data)


@service_router.post(
    "/events/{event_id}/accept",
    status_code=status.HTTP_204_NO_CONTENT
)
async def accept_event(
    event_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.SERVICE_OFFICER))
):
    await ServiceService.accept_event(db, user.id, event_id)


@service_router.post(
    "/events/{event_id}/reject",
    status_code=status.HTTP_204_NO_CONTENT
)
async def reject_event(
    event_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.SERVICE_OFFICER))
):
    await ServiceService.reject_event(db, user.id, event_id)


@service_router.get(
    "/announcements",
    response_model=list[ServiceAnnouncementRead]
)
async def get_announcements(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.SERVICE_OFFICER))
):
    return await ServiceService.get_announcements(db, user.id)


@service_router.get(
    "/announcements/{announcement_id}",
    response_model=ServiceAnnouncementRead
)
async def get_announcement(
    announcement_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.SERVICE_OFFICER))
):
    return await ServiceService.get_announcement(
        db, user.id, announcement_id
    )


@service_router.get(
    "/availability",
    response_model=list[ServiceAvailabilityRead]
)
async def get_availability(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.SERVICE_OFFICER))
):
    return await ServiceService.get_availability(db, user.id)


@service_router.post(
    "/availability",
    response_model=list[ServiceAvailabilityRead],
    status_code=status.HTTP_201_CREATED
)
async def set_availability(
    data: ServiceAvailabilityBatchCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.SERVICE_OFFICER))
):
    return await ServiceService.set_availability(db, user.id, data)


@service_router.put(
    "/availability",
    response_model=list[ServiceAvailabilityRead]
)
async def replace_availability_calendar(
    data: ServiceAvailabilityCalendarReplace,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.SERVICE_OFFICER))
):
    return await ServiceService.replace_availability_calendar(db, user.id, data)
