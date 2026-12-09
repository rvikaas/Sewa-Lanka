import uuid

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import Index

from models.base import Base

class MobileEvent(Base):
    __tablename__ = "mobile_events"

    event_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        server_default=text("gen_random_uuid()"),
    )

    created_by_user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id"),
        nullable=False,
    )

    event_name: Mapped[str] = mapped_column(Text, nullable=False)
    target_location: Mapped[str] = mapped_column(Text, nullable=False)
    target_district: Mapped[str | None] = mapped_column(Text)

    submission_deadline: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )

    availability_search_after: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True)
    )

    venue: Mapped[str | None] = mapped_column(Text)

    start_datetime: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True)
    )

    end_datetime: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True)
    )

    status: Mapped[str] = mapped_column(
        Text, nullable=False, server_default=text("'draft'")
    )

    scheduling_status: Mapped[str] = mapped_column(
        Text, nullable=False, server_default=text("'collecting_requests'")
    )

    demand_analysis: Mapped[str | None] = mapped_column(Text)

    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=text("now()"),
    )

    __table_args__ = (
        CheckConstraint(
            "end_datetime IS NULL OR start_datetime IS NULL "
            "OR end_datetime > start_datetime",
            name="check_event_dates",
        ),
        Index("ix_mobile_events_submission_deadline", "submission_deadline"),
    )
