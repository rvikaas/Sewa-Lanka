from datetime import datetime
from uuid import UUID
from pydantic import Field, field_validator, model_validator

from shared.schemas.base import BaseSchema


class CitizenProfileCreate(BaseSchema):
    full_name: str = Field(min_length=2, max_length=120)
    phone: str | None = Field(default=None, max_length=20)
    address: str | None = Field(default=None, max_length=255)
    location: str | None = Field(default=None, max_length=255)
    district: str | None = Field(default=None, max_length=100)
    preferred_language: str | None = Field(default=None, max_length=100)
    is_active: bool = Field(default=True)

    @field_validator("full_name")
    @classmethod
    def validate_name(cls, value):
        value = value.strip()
        if not value:
            raise ValueError("Name cannot be empty")
        return value


class CitizenProfileUpdate(BaseSchema):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, max_length=20)
    address: str | None = Field(default=None, max_length=255)
    location: str | None = Field(default=None, max_length=255)
    district: str | None = Field(default=None, max_length=100)
    preferred_language: str | None = Field(default=None, max_length=100)

    @model_validator(mode="after")
    def check_update_fields(self):
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")
        if "full_name" in self.model_fields_set and self.full_name is None:
            raise ValueError("full_name cannot be null")
        if "address" in self.model_fields_set and "location" in self.model_fields_set:
            raise ValueError("Provide either address or location, not both")
        return self


class CitizenFeedbackCreate(BaseSchema):
    event_id: UUID
    rating: int = Field(ge=1, le=5)
    comment: str | None = Field(default=None, max_length=2000)


class CitizenFeedbackRead(BaseSchema):
    feedback_id: UUID
    event_id: UUID
    citizen_id: UUID
    rating: int
    comment: str | None = None
    submitted_at: datetime


class CitizenRequestCreate(BaseSchema):
    event_id: UUID
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(min_length=10, max_length=3000)


class CitizenRequestUpdate(BaseSchema):
    title: str | None = Field(default=None, min_length=3, max_length=200)
    description: str | None = Field(default=None, min_length=10, max_length=3000)

    @model_validator(mode="after")
    def check_update_fields(self):
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")

        for field in self.model_fields_set:
            if getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null")

        return self


class CitizenRequestFilters(BaseSchema):
    event_id: UUID | None = None


class CitizenEventFilters(BaseSchema):
    district: str | None = None
    status: str | None = None


class CitizenAnnouncementRead(BaseSchema):
    announcement_id: UUID
    event_id: UUID
    announcement_type: str
    language: str
    content: str
    published_at: datetime
    read_at: datetime | None = None