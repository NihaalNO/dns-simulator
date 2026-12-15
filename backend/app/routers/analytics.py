from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.routers.auth import get_current_user
from app.schemas import (
    AnalyticsDistributionResponse,
    AnalyticsOverviewResponse,
    AnalyticsQueryItem,
    UserResponse,
)
from app.services.cache_service import cache_service
from app.services.storage_service import storage_service

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/overview", response_model=AnalyticsOverviewResponse)
def get_analytics_overview(
    current_user: UserResponse = Depends(get_current_user),
) -> AnalyticsOverviewResponse:
    stats = cache_service.get_stats()
    return storage_service.get_analytics_overview(
        user_id=current_user.id,
        cache_hits=stats.hits,
        cache_misses=stats.misses,
    )


@router.get("/queries", response_model=List[AnalyticsQueryItem])
def get_recent_queries(
    limit: int = Query(default=50, ge=1, le=200),
    source_type: Optional[str] = Query(default=None),
    user_id: Optional[str] = Query(default=None),
    current_user: UserResponse = Depends(get_current_user),
) -> List[AnalyticsQueryItem]:
    if user_id is not None and user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access another user's query history.",
        )
    return storage_service.get_queries(
        user_id=current_user.id,
        limit=limit,
        source_type=source_type,
    )


@router.get("/queries/{query_id}", response_model=AnalyticsQueryItem)
def get_query_detail(
    query_id: str,
    current_user: UserResponse = Depends(get_current_user),
) -> AnalyticsQueryItem:
    return storage_service.get_query_by_id(query_id=query_id, user_id=current_user.id)


@router.get("/distribution", response_model=AnalyticsDistributionResponse)
def get_analytics_distribution(
    current_user: UserResponse = Depends(get_current_user),
) -> AnalyticsDistributionResponse:
    return storage_service.get_analytics_distribution(user_id=current_user.id)
