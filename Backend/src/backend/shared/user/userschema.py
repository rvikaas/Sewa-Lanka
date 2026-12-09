from uuid import UUID

from shared.schemas.base import BaseSchema
from shared.user.enum import UserRole


class UserRead(BaseSchema):
    id: UUID
    full_name: str
    role: UserRole
    phone: str | None = None
    preferred_language: str | None = None
    location: str | None = None
    district: str | None = None
    is_active: bool| None = None