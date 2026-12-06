from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    UploadFile,
    status
)
from sqlalchemy.ext.asyncio import AsyncSession

from database.database import get_db
from models.user import User
from shared.schemas.schema import CitizenRequestRead
from citizen.citizen_service import CitizenRequestService
from shared.user.dependencies import require_roles
from shared.user.enum import UserRole

citizen_router = APIRouter(
    prefix="/api/citizen/request",
    tags=["citizen"]
)


@citizen_router.post(
    "",
    response_model=CitizenRequestRead,
    status_code=status.HTTP_201_CREATED
)
async def create_request(
    event_id: UUID = Form(...),
    message: str | None = Form(None),
    audio: UploadFile | None = File(None),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.CITIZEN))
):

    # Require either text or audio, but not both
    has_message = bool(message and message.strip())
    has_audio = audio is not None

    if has_message == has_audio:
        raise HTTPException(
            status_code=422,
            detail="Provide either a text message or an audio file"
        )

    audio_bytes = None
    mime_type = None

    # Read uploaded audio
    if audio:
        allowed_types = {
            "audio/mpeg",
            "audio/wav",
            "audio/webm",
            "audio/ogg",
            "audio/mp4",
            "audio/aac",
            "audio/flac"
        }

        if audio.content_type not in allowed_types:
            raise HTTPException(
                status_code=415,
                detail="Unsupported audio format"
            )

        audio_bytes = await audio.read()

        if not audio_bytes:
            raise HTTPException(
                status_code=422,
                detail="Uploaded audio file is empty"
            )

        if len(audio_bytes) > 10 * 1024 * 1024:
            raise HTTPException(
                status_code=413,
                detail="Audio file must be 10 MB or smaller"
            )

        mime_type = audio.content_type

    return await CitizenRequestService.create_request(
        db=db,
        citizen_id=user.id,
        event_id=event_id,
        message=message.strip() if has_message else None,
        audio_bytes=audio_bytes,
        mime_type=mime_type
    )