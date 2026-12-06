from typing import Literal
from pydantic import BaseModel, Field


class RequestClassification(BaseModel):
    input_type: Literal["text", "audio"]

    input_language: str = Field(
        description="ISO 639-1 language code, such as si, ta, or en"
    )

    request_text: str = Field(
        description="Original text or accurate audio transcription"
    )

    service_id: str | None = Field(
        description="Exact service UUID from the available service list, or null"
    )


class EventAnnouncementContent(BaseModel):
    content: str = Field(
        min_length=1,
        description="A concise, factual citizen announcement in the requested language"
    )
