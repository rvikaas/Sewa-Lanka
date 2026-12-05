import uuid

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import Index

from models.base import Base

class CitizenRequest(Base):
    __tablename__ = "citizen_requests"

    request_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        server_default=text("gen_random_uuid()"),
    )

    event_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("mobile_events.event_id", ondelete="CASCADE"),
        nullable=False,
    )

    citizen_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id"),
        nullable=False,
    )

    assigned_service_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        nullable=True,
    )

    input_type: Mapped[str] = mapped_column(Text, nullable=False)
    input_language: Mapped[str] = mapped_column(Text, nullable=False)
    request_text: Mapped[str] = mapped_column(Text, nullable=False)

    status: Mapped[str] = mapped_column(Text, nullable=False)

    officer_note: Mapped[str | None] = mapped_column(Text)

    submitted_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=text("now()"),
    )

    completed_at: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True)
    )

    __table_args__ = (
        ForeignKeyConstraint(
            ["event_id", "assigned_service_id"],
            ["event_services.event_id", "event_services.service_id"],
            name="fk_request_event_service",
        ),
        CheckConstraint(
            "completed_at IS NULL OR completed_at >= submitted_at",
            name="check_request_completion_date",
        ),
        Index("ix_citizen_requests_event_id", "event_id"),
        Index("ix_citizen_requests_citizen_id", "citizen_id"),
        Index(
            "ix_citizen_requests_assigned_service",
            "event_id",
            "assigned_service_id",
            postgresql_where=text("assigned_service_id IS NOT NULL"),
        ),
    )
