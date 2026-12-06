from uuid import UUID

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
