from fastapi import APIRouter

from app.core.database import init_db

router = APIRouter()


@router.get("/health")
def health():
    return {"status": "ok", "service": "BriefReady"}


@router.get("/ready")
def ready():
    init_db()
    return {"status": "ready", "service": "BriefReady"}
