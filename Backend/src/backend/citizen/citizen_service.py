from datetime import datetime, timezone
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from models.citizen_request import CitizenRequest
from citizen.citizen_repository import (
    CitizenRequestRepository
)
from gemini.gemini import classify_request


class CitizenRequestService:

    @staticmethod
    async def get_announcements(
        db: AsyncSession,
        citizen_id: UUID
    ):
        return await CitizenRequestRepository.get_announcements_by_citizen(
            db, citizen_id
        )

    @staticmethod
    async def mark_announcement_read(
        db: AsyncSession,
        citizen_id: UUID,
        announcement_id: UUID
    ):
        announcement = await CitizenRequestRepository.get_announcement_by_id(
            db, citizen_id, announcement_id
        )
        if not announcement:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Announcement not found"
            )

        if announcement.read_at is None:
            announcement.read_at = datetime.now(timezone.utc)
            return await CitizenRequestRepository.save_announcement_read_state(
                db, announcement
            )

        return announcement

    @staticmethod
    async def get_requests(
        db: AsyncSession,
        citizen_id: UUID
    ):
        return await CitizenRequestRepository.get_requests_by_citizen(
            db, citizen_id
        )

    @staticmethod
    async def get_request(
        db: AsyncSession,
        citizen_id: UUID,
        request_id: UUID
    ):
        request = await CitizenRequestRepository.get_by_id(
            db, citizen_id, request_id
        )

        if not request:
            raise HTTPException(
                status_code=404,
                detail="Request not found"
            )

        return request

    @staticmethod
    async def delete_request(
        db: AsyncSession,
        citizen_id: UUID,
        request_id: UUID
    ):
        request = await CitizenRequestService.get_request(
            db, citizen_id, request_id
        )

        await CitizenRequestRepository.delete(db, request)

    @staticmethod
    async def create_request(
        db: AsyncSession,
        citizen_id: UUID,
        event_id: UUID,
        message: str | None,
        audio_bytes: bytes | None,
        mime_type: str | None
    ):

        event = await CitizenRequestRepository.get_event(db, event_id)
        if not event:
            raise HTTPException(
                status_code=404,
                detail="Event not found"
            )

        if event.status != "draft":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Requests are not being accepted for this event"
            )

        if datetime.now(timezone.utc) > event.submission_deadline:
            raise HTTPException(
                status_code=status.HTTP_410_GONE,
                detail="The submission deadline has passed"
            )

        # 2. Get services participating in this event
        services = await CitizenRequestRepository.get_all_services(db)

        if not services:
            raise HTTPException(
                status_code=422,
                detail="No service available in DB"
            )

        # 3. Prepare service information for Gemini
        service_list = [
            {
                "service_id": str(service.service_id),
                "service_name": service.service_name,
                "description": service.description
            }
            for service in services
        ]

        input_type = "audio" if audio_bytes is not None else "text"



        # 4. Send citizen request to Gemini
        try:
            classification = await classify_request(
                message=message,
                audio_bytes=audio_bytes,
                mime_type=mime_type,
                input_type=input_type,
                services=service_list
            )

        except Exception as exc:
            raise HTTPException(
                status_code=502,
                detail="Unable to analyze the citizen request - Gemini service error"
            ) from exc

        # 5. Check whether Gemini identified a service
        if not classification.service_id:
            raise HTTPException(
                status_code=422,
                detail="Could not identify a suitable service for this request - Gemini service error"
            )

        # 6. Validate the selected service against this event
        valid_service_ids = {
            str(service.service_id) for service in services
        }

        if classification.service_id not in valid_service_ids:
            raise HTTPException(
                status_code=502,
                detail="AI returned an invalid service ID"
            )

        # 7. Get the request text or audio transcription
        request_text = (
            message.strip()
            if message
            else classification.request_text.strip()
        )

        if not request_text:
            raise HTTPException(
                status_code=422,
                detail="Could not extract the request text"
            )

        # 8. Create database record
        new_request = CitizenRequest(
            citizen_id=citizen_id,
            event_id=event_id,
            input_type=classification.input_type,
            input_language=classification.input_language,
            request_text=request_text,
            assigned_service_id=UUID(classification.service_id),
            status="pending"
        )

        # Recheck under a row lock so a request cannot commit after its deadline.
        event = await CitizenRequestRepository.get_event(
            db, event_id, for_update=True
        )

        if not event:
            await db.rollback()
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Event not found"
            )

        if event.status != "draft":
            await db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Requests are not being accepted for this event"
            )

        if datetime.now(timezone.utc) > event.submission_deadline:
            await db.rollback()
            raise HTTPException(
                status_code=status.HTTP_410_GONE,
                detail="The submission deadline has passed"
            )

        # Save the request and its event/service assignment atomically.
        return await CitizenRequestRepository.create_request_and_update_event_service(
            db,
            new_request,
            UUID(classification.service_id)
        )