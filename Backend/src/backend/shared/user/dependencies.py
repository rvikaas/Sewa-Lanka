
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from supabase_auth.errors import AuthApiError
from sqlalchemy.ext.asyncio import AsyncSession
from uuid import UUID

from database.supabase import supabase
from database.database import get_db
from models.user import User
from shared.user.enum import UserRole
from shared.user.user_repository import UserRepository

security = HTTPBearer()


async def get_authenticated_auth_user(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    token = credentials.credentials

    try:
        response = supabase.auth.get_user(token)
        return response.user

    except AuthApiError:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )


async def get_current_user(
    auth_user=Depends(get_authenticated_auth_user),
    db: AsyncSession = Depends(get_db)
):
    user = await UserRepository.get_by_id(
        db,
        UUID(auth_user.id)
    )

    if not user:
        raise HTTPException(
            status_code=404,
            detail="User profile not found"
        )

    return user


def require_roles(*allowed_roles: UserRole):

    async def role_checker(
        user: User = Depends(get_current_user)
    ):
        if user.role not in allowed_roles:
            raise HTTPException(
                status_code=403,
                detail="Insufficient permissions"
            )

        return user

    return role_checker