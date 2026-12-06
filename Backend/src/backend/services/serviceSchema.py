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


class ServiceProfileUpdate(BaseSchema):
    contact_phone: str | None = Field(default=None, max_length=20)
    contact_email: str | None = Field(default=None, max_length=320)

    @model_validator(mode="after")
    def check_update_fields(self):
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")
        return self


class ServiceProfileRead(BaseSchema):
    service_id: UUID
    user_id: UUID
    service_name: str
    description: str | None = None
    contact_phone: str | None = None
    contact_email: str | None = None
    has_sinhala_officers: bool
    has_tamil_officers: bool
    is_active: bool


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
