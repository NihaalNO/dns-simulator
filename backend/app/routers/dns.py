from typing import List, Optional
from fastapi import APIRouter, Depends, Query

from app.routers.auth import get_current_user
from app.schemas import (
    CacheCompareResponse,
    CacheConfigRequest,
    CacheEntryResponse,
    CacheExpireRequest,
    CacheStatsResponse,
    FailureSimulationRequest,
    FailureSimulationResponse,
    LookupResponse,
    RecordType,
    SimulateRequest,
    SimulateResponse,
    UserResponse,
)
from app.services.cache_service import cache_service
from app.services.dns_service import dns_service
from app.services.simulator_service import simulator_service

router = APIRouter(prefix="/api/dns", tags=["DNS"])


@router.get("/lookup", response_model=LookupResponse)
def dns_lookup(
    domain: str = Query(..., min_length=1, max_length=253),
    type: RecordType = Query(default=RecordType.A, alias="type"),
    resolver: Optional[str] = Query(default=None),
    bypass_cache: bool = Query(default=False),
    current_user: UserResponse = Depends(get_current_user),
) -> LookupResponse:
    return dns_service.lookup(
        domain=domain,
        record_type=type,
        resolver_ip=resolver,
        bypass_cache=bypass_cache,
        user_id=current_user.id,
    )


@router.post("/simulate", response_model=SimulateResponse)
def simulate_dns_resolution(
    payload: SimulateRequest,
    current_user: UserResponse = Depends(get_current_user),
) -> SimulateResponse:
    return simulator_service.simulate_resolution(
        domain=payload.domain,
        record_type=payload.record_type,
        mode=payload.mode,
        user_id=current_user.id,
    )


@router.get("/cache", response_model=List[CacheEntryResponse])
def list_cache_entries(
    _: UserResponse = Depends(get_current_user),
) -> List[CacheEntryResponse]:
    return cache_service.list_entries()


@router.delete("/cache")
def clear_cache(
    _: UserResponse = Depends(get_current_user),
) -> dict:
    cleared = cache_service.clear()
    return {"cleared_entries": cleared, "message": f"Cleared {cleared} cached DNS entries."}


@router.get("/cache/stats", response_model=CacheStatsResponse)
def get_cache_stats(
    _: UserResponse = Depends(get_current_user),
) -> CacheStatsResponse:
    return cache_service.get_stats()


@router.post("/cache/configure", response_model=CacheStatsResponse)
def configure_cache(
    payload: CacheConfigRequest,
    _: UserResponse = Depends(get_current_user),
) -> CacheStatsResponse:
    cache_service.configure(
        enabled=payload.enabled,
        ttl_override=payload.ttl_override,
        clear_ttl_override=payload.clear_ttl_override,
    )
    return cache_service.get_stats()


@router.post("/cache/expire")
def expire_cache(
    payload: CacheExpireRequest,
    _: UserResponse = Depends(get_current_user),
) -> dict:
    expired = cache_service.expire_entries(
        domain=payload.domain,
        record_type=payload.record_type,
    )
    return {"expired_entries": expired, "message": f"Expired {expired} cached DNS entries."}


@router.post("/cache/compare", response_model=CacheCompareResponse)
def compare_cached_vs_uncached(
    domain: str = Query(..., min_length=1, max_length=253),
    type: RecordType = Query(default=RecordType.A, alias="type"),
    current_user: UserResponse = Depends(get_current_user),
) -> CacheCompareResponse:
    return dns_service.compare_cached_vs_uncached(
        domain=domain,
        record_type=type,
        user_id=current_user.id,
    )


@router.post("/failure-simulation", response_model=FailureSimulationResponse)
def run_failure_simulation(
    payload: FailureSimulationRequest,
    current_user: UserResponse = Depends(get_current_user),
) -> FailureSimulationResponse:
    return simulator_service.simulate_failure(
        domain=payload.domain,
        scenario=payload.scenario,
        record_type=payload.record_type,
        user_id=current_user.id,
    )
