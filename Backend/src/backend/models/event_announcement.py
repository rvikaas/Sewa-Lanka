import uuid

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import Index

from models.base import Base

class EventAnnouncement(Base):
    __tablename__ = "event_announcements"

    announcement_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        server_default=text("gen_random_uuid()"),
    )

    event_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("mobile_events.event_id", ondelete="CASCADE"),
        nullable=False,
    )

    citizen_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
    )

    announcement_type: Mapped[str] = mapped_column(
        Text, nullable=False
    )

    language: Mapped[str] = mapped_column(Text, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)

    status: Mapped[str] = mapped_column(Text, nullable=False)

    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=text("now()"),
    )

    published_at: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True)
    )

    read_at: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True)
    )

    __table_args__ = (
        Index("ix_event_announcements_event_id", "event_id"),
        Index(
            "ix_event_announcements_citizen_event",
            "citizen_id",
            "event_id",
            "status",
        ),
    )
