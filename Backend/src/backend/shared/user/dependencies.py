from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from supabase import AuthApiError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from database.supabase import supabase
from database.database import get_db
from models.user import User
from shared.user.enum import UserRole

security = HTTPBearer()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: AsyncSession = Depends(get_db)
):
    token = credentials.credentials

    try:
        response = supabase.auth.get_user(token)
        auth_user_id = response.user.id

    except AuthApiError:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )

    result = await db.execute(
        select(User).where(User.id == auth_user_id)
    )

    user = result.scalar_one_or_none()

    if user is None:
        raise HTTPException(
            status_code=403,
            detail="User not found"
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