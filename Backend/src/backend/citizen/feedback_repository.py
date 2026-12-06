from uuid import UUID

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from models.citizen_feedback import CitizenFeedback
from models.event_service import EventService
from models.mobile_event import MobileEvent


class CitizenFeedbackRepository:

    @staticmethod
    async def get_event(db: AsyncSession, event_id: UUID):
        result = await db.execute(
            select(MobileEvent).where(MobileEvent.event_id == event_id)
        )
        return result.scalar_one_or_none()

    @staticmethod
    async def get_by_event_and_citizen(
        db: AsyncSession,
        event_id: UUID,
        citizen_id: UUID
    ):
        result = await db.execute(
            select(CitizenFeedback).where(
                CitizenFeedback.event_id == event_id,
                CitizenFeedback.citizen_id == citizen_id
            )
        )
        return result.scalar_one_or_none()

    @staticmethod
    async def create(db: AsyncSession, feedback: CitizenFeedback):
        try:
            db.add(feedback)
            await db.commit()
            await db.refresh(feedback)
            return feedback
        except IntegrityError:
            await db.rollback()
            raise

    @staticmethod
    async def get_all(db: AsyncSession):
        result = await db.execute(
            select(CitizenFeedback).order_by(
                CitizenFeedback.submitted_at.desc()
            )
        )
        return result.scalars().all()

    @staticmethod
    async def get_by_service(db: AsyncSession, service_id: UUID):
        result = await db.execute(
            select(CitizenFeedback)
            .join(
                EventService,
                EventService.event_id == CitizenFeedback.event_id
            )
            .where(EventService.service_id == service_id)
            .order_by(CitizenFeedback.submitted_at.desc())
        )
        return result.scalars().all()
