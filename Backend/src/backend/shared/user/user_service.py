
import datetime

from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from uuid import UUID

from models.user import User
from citizen.citizenSchema import CitizenProfileCreate, CitizenProfileUpdate
from shared.user.enum import UserRole
from shared.user.user_repository import UserRepository


class UserService:

    @staticmethod
    async def register_citizen(
        db: AsyncSession,
        user_id: UUID,
        data: CitizenProfileCreate
    ):
        existing_user = await UserRepository.get_by_id(
            db,
            user_id
        )

        if existing_user:
            raise HTTPException(
                status_code=409,
                detail="User profile already exists"
            )

        user = User(
            id=user_id,
            full_name=data.full_name,
            phone=data.phone,
            location=data.location,
            district=data.district,
            preferred_language=data.preferred_language,
            role=UserRole.CITIZEN.value,
            created_at=datetime.datetime.now(datetime.timezone.utc)
        )

        return await UserRepository.create(db, user)

    @staticmethod
    async def get_my_profile(user):
        return user

    @staticmethod
    async def update_my_profile(
        db: AsyncSession,
        user: User,
        data: CitizenProfileUpdate
    ):
        fields = data.model_dump(exclude_unset=True)
        if "address" in fields:
            fields["location"] = fields.pop("address")
        return await UserRepository.update(db, user, fields)
