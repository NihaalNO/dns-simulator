from datetime import datetime, timezone
from fastapi import APIRouter

from app.config import get_settings
from app.database import db_manager
from app.schemas import HealthResponse
from app.services.storage_service import storage_service

router = APIRouter(prefix="/api", tags=["Health"])


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    settings = get_settings()
    return HealthResponse(
        status="ok",
        service="DomainFlow API",
        version="1.0.0",
        database_connected=db_manager.connected,
        database_configured=db_manager.configured,
        database_error=db_manager.last_error,
        persistence_mode=storage_service.persistence_mode,
        default_resolver=settings.default_dns_resolver,
        timestamp=datetime.now(timezone.utc),
    )
