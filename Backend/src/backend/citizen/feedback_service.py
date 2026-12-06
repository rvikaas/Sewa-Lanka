from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from citizen.citizenSchema import CitizenFeedbackCreate
from citizen.feedback_repository import CitizenFeedbackRepository
from models.citizen_feedback import CitizenFeedback


class CitizenFeedbackService:

    @staticmethod
    async def create(
        db: AsyncSession,
        citizen_id: UUID,
        data: CitizenFeedbackCreate
    ):
        event = await CitizenFeedbackRepository.get_event(db, data.event_id)
        if not event:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Event not found"
            )

        existing = await CitizenFeedbackRepository.get_by_event_and_citizen(
            db, data.event_id, citizen_id
        )
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Feedback has already been submitted for this event"
            )

        feedback = CitizenFeedback(
            event_id=data.event_id,
            citizen_id=citizen_id,
            rating=data.rating,
            comments=data.comment
        )
        try:
            created = await CitizenFeedbackRepository.create(db, feedback)
            return CitizenFeedbackService._as_read_record(created)
        except IntegrityError as exc:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Feedback has already been submitted for this event"
            ) from exc

    @staticmethod
    async def get_all(db: AsyncSession):
        records = await CitizenFeedbackRepository.get_all(db)
        return [CitizenFeedbackService._as_read_record(item) for item in records]

    @staticmethod
    async def get_by_service(db: AsyncSession, service_id: UUID):
        records = await CitizenFeedbackRepository.get_by_service(db, service_id)
        return [CitizenFeedbackService._as_read_record(item) for item in records]

    @staticmethod
    def _as_read_record(feedback: CitizenFeedback):
        return {
            "feedback_id": feedback.feedback_id,
            "event_id": feedback.event_id,
            "citizen_id": feedback.citizen_id,
            "rating": feedback.rating,
            "comment": feedback.comments,
            "submitted_at": feedback.submitted_at
        }
