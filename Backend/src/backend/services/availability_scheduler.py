from datetime import datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models.service_availability import ServiceAvailability

MINIMUM_SCHEDULE_DELAY_DAYS = 14


async def get_service_availability_ranges(
    db: AsyncSession,
    service_ids: list[UUID]
) -> dict[UUID, list[tuple[datetime, datetime]]]:
    result = await db.execute(
        select(ServiceAvailability).where(
            ServiceAvailability.service_id.in_(service_ids),
            ServiceAvailability.availability_status == "available"
        )
    )

    ranges: dict[UUID, list[tuple[datetime, datetime]]] = {
        service_id: [] for service_id in service_ids
    }

    for availability in result.scalars().all():
        ranges[availability.service_id].append(
            (availability.start_datetime, availability.end_datetime)
        )

    for service_ranges in ranges.values():
        service_ranges.sort(key=lambda slot: slot[0])

    return ranges


def find_common_availability(
    ranges_by_service: dict[UUID, list[tuple[datetime, datetime]]],
    not_before: datetime
) -> tuple[datetime, datetime] | None:
    if not ranges_by_service or any(
        not ranges for ranges in ranges_by_service.values()
    ):
        return None

    service_ranges = iter(ranges_by_service.values())
    overlaps = next(service_ranges)

    for ranges in service_ranges:
        overlaps = [
            (max(first_start, next_start), min(first_end, next_end))
            for first_start, first_end in overlaps
            for next_start, next_end in ranges
            if max(first_start, next_start) < min(first_end, next_end)
        ]

        if not overlaps:
            return None

    candidates = [
        (max(start, not_before), end)
        for start, end in overlaps
        if end > not_before
    ]

    if not candidates:
        return None

    return min(candidates, key=lambda slot: slot[0])
