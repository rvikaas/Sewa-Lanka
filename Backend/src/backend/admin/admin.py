from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from admin.adminSchema import MobileEventCreate
from admin.admin_service import AdminService
from database.database import get_db
from models.user import User
from shared.schemas.schema import MobileEventRead
from shared.user.dependencies import require_roles
from shared.user.enum import UserRole

admin_router = APIRouter(
    prefix="/api/admin/events",
    tags=["admin"]
)


@admin_router.post(
    "",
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
