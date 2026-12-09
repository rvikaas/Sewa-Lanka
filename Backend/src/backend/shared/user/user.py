
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from uuid import UUID

from database.database import get_db
from citizen.citizenSchema import CitizenProfileCreate, CitizenProfileUpdate
from shared.user.userschema import UserRead
from shared.user.user_service import UserService
from shared.user.dependencies import (
    get_authenticated_auth_user,
    get_current_user
)

user_router = APIRouter(
    prefix="/api/users",
    tags=["users"]
)


@user_router.post(
    "/register",
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED
)
async def register_citizen(
    data: CitizenProfileCreate,
    auth_user=Depends(get_authenticated_auth_user),
    db: AsyncSession = Depends(get_db)
):
    return await UserService.register_citizen(
        db,
        UUID(auth_user.id),
        data
    )


@user_router.get(
    "/me",
    response_model=UserRead
)
async def get_my_profile(
    user=Depends(get_current_user)
):
    return await UserService.get_my_profile(user)


@user_router.patch(
    "/me",
    response_model=UserRead
)
async def update_my_profile(
    data: CitizenProfileUpdate,
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user)
):
    return await UserService.update_my_profile(db, user, data)
