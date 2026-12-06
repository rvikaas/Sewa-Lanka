from fastapi import FastAPI

from admin.admin import admin_router
from shared.user.user import user_router
from citizen.citizen import citizen_router
from services.service import service_router

app = FastAPI(
    title="GDG Hackathon",
    description="Backend API for GDG Hackathon",
    version="0.1.0")


app.include_router(user_router)
app.include_router(citizen_router)
app.include_router(admin_router)
app.include_router(service_router)
