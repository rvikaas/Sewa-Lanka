from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from citizen.citizenSchema import CitizenAnnouncementRead
from citizen.citizen_service import CitizenRequestService
from database.database import get_db
from models.user import User
from shared.user.dependencies import require_roles
from shared.user.enum import UserRole

citizen_announcement_router = APIRouter(
    prefix="/api/citizen/announcements",
    tags=["citizen"]
)


@citizen_announcement_router.get(
    "",
    response_model=list[CitizenAnnouncementRead]
)
async def get_citizen_announcements(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.CITIZEN))
):
    return await CitizenRequestService.get_announcements(
        db, user.id
    )


@citizen_announcement_router.patch(
    "/{announcement_id}/read",
    response_model=CitizenAnnouncementRead
)
async def mark_citizen_announcement_read(
    announcement_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.CITIZEN))
):
    return await CitizenRequestService.mark_announcement_read(
        db, user.id, announcement_id
    )
