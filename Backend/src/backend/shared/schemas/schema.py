from uuid import UUID
from datetime import datetime, date, time

from shared.schemas.base import BaseSchema
from shared.schemas.enums import EventStatus, RequestStatus
from shared.user.enum import UserRole


class UserRead(BaseSchema):
    id: UUID
    full_name: str
    role: UserRole
    phone: str | None = None
    address: str | None = None
    department_id: UUID | None = None


# class DepartmentRead(BaseSchema):
#     id: UUID
#     name: str
#     description: str | None = None


class MobileEventRead(BaseSchema):
    event_id: UUID
    created_by_user_id: UUID
    event_name: str
    target_location: str
    target_district: str | None = None
    submission_deadline: datetime
    venue: str | None = None
    venue_address: str | None = None
    start_datetime: datetime | None = None
    end_datetime: datetime | None = None
    status: EventStatus
    scheduling_status: str = "collecting_requests"
    demand_analysis: str | None = None
    created_at: datetime


class EventServiceRead(BaseSchema):
    event_id: UUID
    service_id: UUID


class CitizenRequestRead(BaseSchema):
    request_id: UUID
    citizen_id: UUID
    event_id: UUID | None = None
    assigned_service_id: UUID | None = None
    assigned_service_name: str | None = None
    citizen_name: str | None = None
    citizen_location: str | None = None
    citizen_district: str | None = None
    input_type: str
    input_language: str
    request_text: str
    status: RequestStatus
    submitted_at: datetime
    completed_at: datetime | None = None


class AnnouncementRead(BaseSchema):
    id: UUID
    title: str
    content: str
    event_id: UUID | None = None
    created_at: datetime