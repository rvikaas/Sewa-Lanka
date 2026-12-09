from typing import Literal
from pydantic import BaseModel, Field


class RequestClassification(BaseModel):
    input_type: Literal["text", "audio", "multimodal"]

    input_language: str = Field(
        description="ISO 639-1 language code, such as si, ta, or en"
    )

    request_text: str = Field(
        description="Original text or accurate audio transcription"
    )

    service_name: str | None = Field(
        description="Exact service name from the available service list, or null"
    )


class EventAnnouncementContent(BaseModel):
    content: str = Field(
        min_length=1,
        description="A concise, factual citizen announcement in the requested language"
    )


class ServiceRequestSummaryContent(BaseModel):
    overview: str = Field(
        min_length=1,
        description="A concise overview of the requests received by one service"
    )
    top_request_topics: list[str] = Field(
        description="Recurring request topics ordered from most to least common"
    )
