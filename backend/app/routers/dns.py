from typing import List, Optional
from fastapi import APIRouter, Query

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
) -> LookupResponse:
    return dns_service.lookup(
        domain=domain,
        record_type=type,
        resolver_ip=resolver,
        bypass_cache=bypass_cache,
    )


@router.post("/simulate", response_model=SimulateResponse)
def simulate_dns_resolution(payload: SimulateRequest) -> SimulateResponse:
    return simulator_service.simulate_resolution(
        domain=payload.domain,
        record_type=payload.record_type,
        mode=payload.mode,
    )


@router.get("/cache", response_model=List[CacheEntryResponse])
def list_cache_entries() -> List[CacheEntryResponse]:
    return cache_service.list_entries()


@router.delete("/cache")
def clear_cache() -> dict:
    cleared = cache_service.clear()
    return {"cleared_entries": cleared, "message": f"Cleared {cleared} cached DNS entries."}


@router.get("/cache/stats", response_model=CacheStatsResponse)
def get_cache_stats() -> CacheStatsResponse:
    return cache_service.get_stats()


@router.post("/cache/configure", response_model=CacheStatsResponse)
def configure_cache(payload: CacheConfigRequest) -> CacheStatsResponse:
    cache_service.configure(
        enabled=payload.enabled,
        ttl_override=payload.ttl_override,
        clear_ttl_override=payload.clear_ttl_override,
    )
    return cache_service.get_stats()


@router.post("/cache/expire")
def expire_cache(payload: CacheExpireRequest) -> dict:
    expired = cache_service.expire_entries(
        domain=payload.domain,
        record_type=payload.record_type,
    )
    return {"expired_entries": expired, "message": f"Expired {expired} cached DNS entries."}


@router.post("/cache/compare", response_model=CacheCompareResponse)
def compare_cached_vs_uncached(
    domain: str = Query(..., min_length=1, max_length=253),
    type: RecordType = Query(default=RecordType.A, alias="type"),
) -> CacheCompareResponse:
    return dns_service.compare_cached_vs_uncached(domain=domain, record_type=type)


@router.post("/failure-simulation", response_model=FailureSimulationResponse)
def run_failure_simulation(payload: FailureSimulationRequest) -> FailureSimulationResponse:
    return simulator_service.simulate_failure(
        domain=payload.domain,
        scenario=payload.scenario,
        record_type=payload.record_type,
    )
