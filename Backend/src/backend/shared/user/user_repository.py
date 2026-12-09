
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession
from uuid import UUID

from models.user import User


class UserRepository:

    @staticmethod
    async def get_by_id(db: AsyncSession, user_id: UUID):
        result = await db.execute(
            select(User).where(User.id == user_id)
        )
        return result.scalar_one_or_none()

    @staticmethod
    async def create(db: AsyncSession, user: User):
        db.add(user)
        await db.commit()
        await db.refresh(user)

        return user

    @staticmethod
    async def update(db: AsyncSession, user: User, fields: dict):
        try:
            for field, value in fields.items():
                setattr(user, field, value)
            await db.commit()
            await db.refresh(user)
            return user
        except SQLAlchemyError:
            await db.rollback()
            raise
