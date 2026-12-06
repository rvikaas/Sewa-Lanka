from datetime import datetime
from uuid import UUID
from pydantic import Field, field_validator, model_validator

from shared.schemas.base import BaseSchema
from shared.schemas.enums import RequestStatus
from shared.schemas.schema import (
    UserRead
)


class ServiceRequestStatusUpdate(BaseSchema):
    status: RequestStatus


class ServiceRequestFilters(BaseSchema):
    status: RequestStatus | None = None
    event_id: UUID | None = None


class ServiceAnnouncementRead(BaseSchema):
    announcement_id: UUID
    event_id: UUID
    announcement_type: str
    language: str
    content: str
    status: str
    created_at: datetime
    published_at: datetime | None = None


class ServiceAvailabilityRead(BaseSchema):
    availability_id: UUID
    service_id: UUID
    start_datetime: datetime
    end_datetime: datetime
    availability_status: str


class ServiceAvailabilityTime(BaseSchema):
    start_datetime: datetime
    end_datetime: datetime

    @field_validator("start_datetime", "end_datetime")
    @classmethod
    def validate_timezone(cls, value):
        if value.utcoffset() is None:
            raise ValueError("Datetime values must include a timezone")
        return value

    @model_validator(mode="after")
    def validate_time_range(self):
        if self.end_datetime <= self.start_datetime:
            raise ValueError("End datetime must be after start datetime")
        return self


class ServiceAvailabilityBatchCreate(BaseSchema):
    availability: list[ServiceAvailabilityTime] = Field(min_length=1)
