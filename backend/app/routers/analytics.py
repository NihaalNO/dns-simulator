from typing import List, Optional
from fastapi import APIRouter, Query

from app.schemas import (
    AnalyticsDistributionResponse,
    AnalyticsOverviewResponse,
    AnalyticsQueryItem,
)
from app.services.cache_service import cache_service
from app.services.storage_service import storage_service

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/overview", response_model=AnalyticsOverviewResponse)
def get_analytics_overview() -> AnalyticsOverviewResponse:
    stats = cache_service.get_stats()
    return storage_service.get_analytics_overview(
        cache_hits=stats.hits,
        cache_misses=stats.misses,
    )


@router.get("/queries", response_model=List[AnalyticsQueryItem])
def get_recent_queries(
    limit: int = Query(default=50, ge=1, le=200),
    source_type: Optional[str] = Query(default=None),
) -> List[AnalyticsQueryItem]:
    return storage_service.get_queries(limit=limit, source_type=source_type)


@router.get("/distribution", response_model=AnalyticsDistributionResponse)
def get_analytics_distribution() -> AnalyticsDistributionResponse:
    return storage_service.get_analytics_distribution()
