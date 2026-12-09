import asyncio
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from admin.admin import admin_router
from citizen.announcement import citizen_announcement_router
from shared.user.user import user_router
from citizen.citizen import citizen_router, feedback_router
from services.service import service_router
from services.event_scheduler import run_event_scheduler


@asynccontextmanager
async def lifespan(app: FastAPI):
    scheduler_task = asyncio.create_task(run_event_scheduler())
    try:
        yield
    finally:
        scheduler_task.cancel()
        try:
            await scheduler_task
        except asyncio.CancelledError:
            pass

app = FastAPI(
    title="GDG Hackathon",
    description="Backend API for GDG Hackathon",
    version="0.1.0",
    lifespan=lifespan
)

cors_origins_env = os.getenv("CORS_ORIGINS", "*").strip()
allow_origins = [o.strip() for o in cors_origins_env.split(",") if o.strip()] if cors_origins_env != "*" else ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", tags=["health"])
async def health_check():
    return {"status": "ok"}

app.include_router(user_router)
app.include_router(citizen_router)
app.include_router(feedback_router)
app.include_router(citizen_announcement_router)
app.include_router(admin_router)
app.include_router(service_router)
