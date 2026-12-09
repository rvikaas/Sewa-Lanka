import calendar
from datetime import datetime, time
from typing import Literal
from uuid import UUID
from pydantic import Field, field_validator, model_validator

from shared.schemas.base import BaseSchema
from shared.schemas.enums import RequestStatus
from shared.schemas.schema import (
    MobileEventRead,
)


class ServiceRequestStatusUpdate(BaseSchema):
    status: Literal["in_progress", "completed"]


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


class ServiceEventRead(MobileEventRead):
    service_confirmation_status: str
    availability_search_after: datetime | None = None


class ServiceRequestSummaryRead(BaseSchema):
    total_requests: int
    language_counts: dict[str, int]
    overview: str
    top_request_topics: list[str]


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
    availability_status: Literal["available", "unavailable"] = "available"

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


class ServiceAvailabilityCalendarReplace(BaseSchema):
    availability: list[ServiceAvailabilityTime] = Field(
        min_length=28,
        max_length=31
    )

    @model_validator(mode="after")
    def validate_calendar(self):
        first = self.availability[0].start_datetime
        year, month = first.year, first.month
        days = {slot.start_datetime.date() for slot in self.availability}
        expected_days = {
            first.date().replace(day=1).replace(day=day)
            for day in range(1, calendar.monthrange(year, month)[1] + 1)
        }

        if days != expected_days or len(days) != len(self.availability):
            raise ValueError(
                "Availability must contain each date in one month exactly once"
            )

        offset = first.utcoffset()
        for slot in self.availability:
            if (
                slot.start_datetime.year != year
                or slot.start_datetime.month != month
                or slot.end_datetime.date() != slot.start_datetime.date()
                or slot.start_datetime.utcoffset() != offset
                or slot.end_datetime.utcoffset() != offset
                or slot.start_datetime.time().replace(tzinfo=None) != time(9)
                or slot.end_datetime.time().replace(tzinfo=None) != time(10)
                or slot.availability_status not in {
                    "available",
                    "unavailable"
                }
            ):
                raise ValueError(
                    "Calendar slots must use 09:00-10:00 and "
                    "available/unavailable status"
                )

        return self
