import uuid

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import Index

from models.base import Base
class EventService(Base):
    __tablename__ = "event_services"

    event_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("mobile_events.event_id", ondelete="CASCADE"),
        primary_key=True,
    )

    service_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("services.service_id"),
        primary_key=True,
    )

    expected_request_count: Mapped[int] = mapped_column(
        Integer, nullable=False
    )

    required_staff_count: Mapped[int] = mapped_column(
        Integer, nullable=False
    )

    sinhala_officer_required: Mapped[bool] = mapped_column(
        Boolean, nullable=False
    )

    tamil_officer_required: Mapped[bool] = mapped_column(
        Boolean, nullable=False
    )

    confirmation_status: Mapped[str] = mapped_column(
        Text, nullable=False
    )

    invited_at: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True)
    )

    responded_at: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True)
    )

    __table_args__ = (
        CheckConstraint(
            "expected_request_count >= 0",
            name="check_expected_request_count",
        ),
        CheckConstraint(
            "required_staff_count >= 0",
            name="check_required_staff_count",
        ),
        Index("ix_event_services_service_id", "service_id"),
    )

