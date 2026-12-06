from uuid import UUID
from datetime import date, datetime, time
from pydantic import Field, field_validator, model_validator

from shared.schemas.base import BaseSchema
from shared.schemas.schema import EventStatus



# -------------------------
# Mobile Events
# -------------------------

class MobileEventCreate(BaseSchema):
    event_name: str = Field(min_length=3, max_length=200)
    target_location: str = Field(min_length=2, max_length=255)
    submission_deadline: datetime
    start_datetime: datetime
    end_datetime: datetime | None = None
    venue: str | None = None
    status: EventStatus = EventStatus.DRAFT

    @field_validator(
        "submission_deadline",
        "start_datetime",
        "end_datetime"
    )
    @classmethod
    def validate_timezone(cls, value):
        if value is not None and value.utcoffset() is None:
            raise ValueError("Datetime values must include a timezone")
        return value

    @model_validator(mode="after")
    def validate_event_dates(self):
        if self.submission_deadline >= self.start_datetime:
            raise ValueError("Submission deadline must be before event start")

        if (
            self.end_datetime is not None
            and self.end_datetime <= self.start_datetime
        ):
            raise ValueError("Event end must be after event start")

        return self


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


# -------------------------
# Announcements
# -------------------------

class AnnouncementCreate(BaseSchema):
    event_id: UUID
    announcement_type: str = Field(min_length=2, max_length=100)
    language: str = Field(min_length=2, max_length=50)
    content: str = Field(min_length=1, max_length=5000)


class AdminAnnouncementRead(BaseSchema):
    announcement_id: UUID
    event_id: UUID
    announcement_type: str
    language: str
    content: str
    status: str
    created_at: datetime
    published_at: datetime | None = None


class AdminAvailabilityRead(BaseSchema):
    availability_id: UUID
    service_id: UUID
    service_name: str
    start_datetime: datetime
    end_datetime: datetime
    availability_status: str


class AnnouncementUpdate(BaseSchema):
    title: str | None = Field(default=None, min_length=3, max_length=200)
    content: str | None = Field(default=None, min_length=10, max_length=5000)
    event_id: UUID | None = None

    @model_validator(mode="after")
    def check_update_fields(self):
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")
        return self