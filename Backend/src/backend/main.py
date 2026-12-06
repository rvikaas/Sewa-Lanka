from fastapi import FastAPI

from shared.user.user import user_router
from citizen.citizen import citizen_router

app = FastAPI(
    title="GDG Hackathon",
    description="Backend API for GDG Hackathon",
    version="0.1.0")


app.include_router(user_router, prefix="/users", tags=["users"])
app.include_router(citizen_router,prefix="/api/citizen/request", tags=["citizen"])

