from uuid import UUID
from datetime import date, datetime, time, timezone
from pydantic import Field, field_validator, model_validator

from shared.schemas.base import BaseSchema
from shared.schemas.schema import EventStatus


# -------------------------
# Mobile Events
# -------------------------

class MobileEventCreate(BaseSchema):
    event_name: str = Field(min_length=3, max_length=200)
    target_location: str = Field(min_length=2, max_length=255)
    target_district: str = Field(min_length=2, max_length=100)
    submission_deadline: datetime
    venue: str | None = None

    @field_validator("submission_deadline")
    @classmethod
    def validate_timezone(cls, value):
        if value.utcoffset() is None:
            raise ValueError("Datetime values must include a timezone")
        if value.astimezone(timezone.utc) <= datetime.now(timezone.utc):
            raise ValueError("Submission deadline must be in the future")
        return value


class MobileEventUpdate(BaseSchema):
    title: str | None = Field(default=None, min_length=3, max_length=200)
    description: str | None = Field(default=None, min_length=10, max_length=3000)
    event_date: date | None = None
    start_time: time | None = None
    end_time: time | None = None
    location: str | None = Field(default=None, min_length=2, max_length=255)
    district: str | None = Field(default=None, min_length=2, max_length=100)
    status: EventStatus | None = None

    @model_validator(mode="after")
    def validate_update(self):
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")

        if self.start_time and self.end_time:
            if self.end_time <= self.start_time:
                raise ValueError("End time must be after start time")

        return self


# -------------------------
# Event Services
# -------------------------

class EventServiceAdd(BaseSchema):
    service_id: UUID


class EventServicesBulkAdd(BaseSchema):
    service_ids: list[UUID] = Field(min_length=1)

    @field_validator("service_ids")
    @classmethod
    def validate_unique_services(cls, value):
        if len(value) != len(set(value)):
            raise ValueError("Duplicate services are not allowed")
        return value


# -------------------------
# Citizen Request Assignment
# -------------------------

class CitizenRequestAssignment(BaseSchema):
    assigned_service_id: UUID


class AdminAvailabilityRead(BaseSchema):
    availability_id: UUID
    service_id: UUID
    service_name: str
    start_datetime: datetime
    end_datetime: datetime
    availability_status: str


class AdminServiceSummaryRead(BaseSchema):
    service_id: UUID
    service_name: str
    is_active: bool
    event_ids: list[UUID]
