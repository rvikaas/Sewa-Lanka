from datetime import datetime, timezone
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from models.citizen_request import CitizenRequest
from shared.schemas.schema import CitizenRequestRead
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
        return [
            {
                **CitizenRequestRead.model_validate(request).model_dump(),
                "citizen_name": citizen_name,
                "citizen_location": location,
                "citizen_district": district,
                "assigned_service_name": service_name,
            }
            for request, citizen_name, location, district, service_name
            in await CitizenRequestRepository.get_requests_by_citizen(
                db, citizen_id
            )
        ]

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
        message: str | None,
        audio_bytes: bytes | None,
        mime_type: str | None
    ):

        services = [
            service
            for service in await CitizenRequestRepository.get_all_services(db)
            if service.is_active
        ]

        if not services:
            raise HTTPException(
                status_code=422,
                detail="No active service is available"
            )

        # 3. Prepare service information for Gemini
        service_list = [
            {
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
        if not classification.service_name:
            raise HTTPException(
                status_code=422,
                detail="Could not identify a suitable service for this request - Gemini service error"
            )

        selected_services = [
            service for service in services
            if service.service_name == classification.service_name
        ]
        if len(selected_services) != 1:
            raise HTTPException(
                status_code=502,
                detail="AI returned an unknown or ambiguous service name"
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
        assigned_service_id = selected_services[0].service_id
        new_request = CitizenRequest(
            citizen_id=citizen_id,
            event_id=None,
            input_type=classification.input_type,
            input_language=classification.input_language,
            request_text=request_text,
            assigned_service_id=assigned_service_id,
            status="pending"
        )

        created_request = await CitizenRequestRepository.create_request_and_update_event_services(
            db, new_request
        )
        return {
            **CitizenRequestRead.model_validate(created_request).model_dump(),
            "assigned_service_name": selected_services[0].service_name,
        }