from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from admin.adminSchema import MobileEventCreate
from admin.event_repository import EventRepository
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
            **data.model_dump()
        )

        return await EventRepository.create(db, event)
