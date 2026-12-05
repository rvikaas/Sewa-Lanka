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

class ServiceAvailability(Base):
    __tablename__ = "service_availability"

    availability_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        server_default=text("gen_random_uuid()"),
    )

    service_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("services.service_id"),
        nullable=False,
    )

    start_datetime: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )

    end_datetime: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )

    availability_status: Mapped[str] = mapped_column(
        Text, nullable=False
    )

    __table_args__ = (
        CheckConstraint(
            "end_datetime > start_datetime",
            name="check_availability_dates",
        ),
        Index("ix_service_availability_service_id", "service_id"),
    )