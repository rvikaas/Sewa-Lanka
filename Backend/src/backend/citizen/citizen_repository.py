from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models.mobile_event import MobileEvent
from models.service import Service
from models.citizen_request import CitizenRequest


class CitizenRequestRepository:

    @staticmethod
    async def event_exists(
        db: AsyncSession,
        event_id: UUID
    ):
        result = await db.execute(
            select(MobileEvent.event_id).where(
                MobileEvent.event_id == event_id
            )
        )

        return result.scalar_one_or_none() is not None

    @staticmethod
    async def get_all_services(db: AsyncSession):
        result = await db.execute(
            select(Service)
        )

        return result.scalars().all()

    @staticmethod
    async def get_requests_by_citizen(
        db: AsyncSession,
        citizen_id: UUID
    ):
        result = await db.execute(
            select(CitizenRequest)
            .where(CitizenRequest.citizen_id == citizen_id)
            .order_by(CitizenRequest.submitted_at.desc())
        )

        return result.scalars().all()

    @staticmethod
    async def get_by_id(
        db: AsyncSession,
        citizen_id: UUID,
        request_id: UUID
    ):
        result = await db.execute(
            select(CitizenRequest).where(
                CitizenRequest.citizen_id == citizen_id,
                CitizenRequest.request_id == request_id
            )
        )

        return result.scalar_one_or_none()

    @staticmethod
    async def create(
        db: AsyncSession,
        request: CitizenRequest
    ):
        try:
            db.add(request)
            await db.commit()
            await db.refresh(request)

            return request

        except Exception:
            await db.rollback()
            raise

    @staticmethod
    async def delete(
        db: AsyncSession,
        request: CitizenRequest
    ):
        try:
            await db.delete(request)
            await db.commit()

        except Exception:
            await db.rollback()
            raise
