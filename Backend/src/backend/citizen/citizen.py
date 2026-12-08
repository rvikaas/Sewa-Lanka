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
from citizen.citizenSchema import CitizenFeedbackCreate, CitizenFeedbackRead
from citizen.citizen_service import CitizenRequestService
from citizen.feedback_service import CitizenFeedbackService
from shared.user.dependencies import require_roles
from shared.user.enum import UserRole

feedback_router = APIRouter(
    prefix="/api/citizen/feedback",
    tags=["citizen"]
)

citizen_router = APIRouter(
    prefix="/api/citizen/request",
    tags=["citizen"]
)


@feedback_router.post(
    "",
    response_model=CitizenFeedbackRead,
    status_code=status.HTTP_201_CREATED
)
async def submit_feedback(
    data: CitizenFeedbackCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.CITIZEN))
):
    return await CitizenFeedbackService.create(db, user.id, data)


@citizen_router.get(
    "",
    response_model=list[CitizenRequestRead]
)
async def get_requests(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.CITIZEN))
):
    return await CitizenRequestService.get_requests(
        db=db,
        citizen_id=user.id
    )


@citizen_router.post(
    "/preview"
)
async def preview_request(
    message: str | None = Form(None),
    audio: UploadFile | None = File(None),
    input_type: str | None = Form(None),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.CITIZEN))
):
    has_message = bool(message and message.strip())
    has_audio = audio is not None
    if not has_message and not has_audio:
        raise HTTPException(status_code=422, detail="Provide a text message or an audio file")

    audio_bytes = None
    mime_type = None
    if audio:
        if audio.content_type is None:
            raise HTTPException(status_code=415, detail="Audio MIME type is missing")
        mime_type = audio.content_type.split(";", 1)[0].strip().lower()
        allowed_types = {"audio/mpeg", "audio/wav", "audio/webm", "audio/ogg", "audio/mp4", "audio/aac", "audio/flac", "audio/x-m4a"}
        if mime_type not in allowed_types:
            raise HTTPException(status_code=415, detail="Unsupported audio format")
        audio_bytes = await audio.read()
        if not audio_bytes:
            raise HTTPException(status_code=422, detail="Uploaded audio file is empty")
        if len(audio_bytes) > 20 * 1024 * 1024:
            raise HTTPException(status_code=413, detail="Audio file must be 20 MB or smaller")

    return await CitizenRequestService.preview_request(
        db=db,
        message=message.strip() if has_message else None,
        audio_bytes=audio_bytes,
        mime_type=mime_type,
        input_type=input_type,
    )


@citizen_router.post(
    "",
    response_model=CitizenRequestRead,
    status_code=status.HTTP_201_CREATED
)
async def create_request(
    message: str | None = Form(None),
    audio: UploadFile | None = File(None),
    input_type: str | None = Form(None),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.CITIZEN))
):

    has_message = bool(message and message.strip())
    has_audio = audio is not None

    if not has_message and not has_audio:
        raise HTTPException(
            status_code=422,
            detail="Provide a text message or an audio file"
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
            "audio/flac",
            "audio/x-m4a"
        }

        if audio.content_type is None:
            raise HTTPException(
                status_code=415,
                detail="Audio MIME type is missing"
            )

        mime_type = audio.content_type.split(";", 1)[0].strip().lower()
        if mime_type not in allowed_types:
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

        if len(audio_bytes) > 20 * 1024 * 1024:
            raise HTTPException(
                status_code=413,
                detail="Audio file must be 20 MB or smaller"
            )


    return await CitizenRequestService.create_request(
        db=db,
        citizen_id=user.id,
        message=message.strip() if has_message else None,
        audio_bytes=audio_bytes,
        mime_type=mime_type,
        input_type=input_type
    )


@citizen_router.get(
    "/{request_id}",
    response_model=CitizenRequestRead
)
async def get_request(
    request_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.CITIZEN))
):
    return await CitizenRequestService.get_request(
        db=db,
        citizen_id=user.id,
        request_id=request_id
    )


@citizen_router.delete(
    "/{request_id}",
    status_code=status.HTTP_204_NO_CONTENT
)
async def delete_request(
    request_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_roles(UserRole.CITIZEN))
):
    await CitizenRequestService.delete_request(
        db=db,
        citizen_id=user.id,
        request_id=request_id
    )
