import asyncio
import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from database.database import AsyncSessionLocal
from models.event_service import EventService
from models.mobile_event import MobileEvent
from services.availability_scheduler import (
    find_common_availability,
    get_service_availability_ranges,
)

logger = logging.getLogger(__name__)
SCHEDULER_INTERVAL_SECONDS = 300
SCHEDULER_BATCH_SIZE = 50
SUBMISSION_WINDOW_DAYS = 14


async def schedule_due_events(
    db: AsyncSession,
    now: datetime | None = None
) -> int:
    now = now or datetime.now(timezone.utc)
    earliest_schedule_time = now - timedelta(
        days=SUBMISSION_WINDOW_DAYS
    )
    result = await db.execute(
        select(MobileEvent)
        .where(
            MobileEvent.status == "draft",
            MobileEvent.start_datetime.is_(None),
            MobileEvent.submission_deadline <= earliest_schedule_time
        )
        .order_by(MobileEvent.submission_deadline)
        .limit(SCHEDULER_BATCH_SIZE)
        .with_for_update(skip_locked=True)
    )
    events = result.scalars().all()
    scheduled_count = 0

    for event in events:
        assignment_result = await db.execute(
            select(EventService)
            .where(EventService.event_id == event.event_id)
            .with_for_update()
        )
        assignments = assignment_result.scalars().all()

        if not assignments:
            continue

        service_ids = [assignment.service_id for assignment in assignments]
        ranges_by_service = await get_service_availability_ranges(
            db, service_ids
        )
        not_before = max(
            event.submission_deadline + timedelta(
                days=SUBMISSION_WINDOW_DAYS
            ),
            event.availability_search_after
            or event.submission_deadline
        )
        slot = find_common_availability(ranges_by_service, not_before)

        if slot is None:
            continue

        event.start_datetime, event.end_datetime = slot
        event.availability_search_after = None
        for assignment in assignments:
            assignment.confirmation_status = "pending"
            assignment.invited_at = now
            assignment.responded_at = None

        scheduled_count += 1

    await db.commit()
    return scheduled_count


async def run_event_scheduler() -> None:
    while True:
        try:
            async with AsyncSessionLocal() as db:
                await schedule_due_events(db)
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("Event availability scheduling failed")

        await asyncio.sleep(SCHEDULER_INTERVAL_SECONDS)
