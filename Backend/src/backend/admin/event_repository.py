from sqlalchemy.ext.asyncio import AsyncSession

from models.mobile_event import MobileEvent


class EventRepository:

    @staticmethod
    async def create(
        db: AsyncSession,
        event: MobileEvent
    ):
        try:
            db.add(event)
            await db.commit()
            await db.refresh(event)

            return event

        except Exception:
            await db.rollback()
            raise
