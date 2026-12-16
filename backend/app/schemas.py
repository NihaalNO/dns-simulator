from datetime import datetime
from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class RecordType(str, Enum):
    A = "A"
    AAAA = "AAAA"
    CNAME = "CNAME"
    MX = "MX"
    NS = "NS"
    TXT = "TXT"
    SOA = "SOA"
    PTR = "PTR"


class ResolutionMode(str, Enum):
    RECURSIVE = "recursive"
    ITERATIVE = "iterative"


class FailureScenario(str, Enum):
    DNS_TIMEOUT = "dns_timeout"
    UNAVAILABLE_RESOLVER = "unavailable_resolver"
    NXDOMAIN = "nxdomain"
    SERVFAIL = "servfail"
    EXPIRED_CACHE = "expired_cache"
    MISCONFIGURED_DOMAIN = "misconfigured_domain"


class DNSRecordItem(BaseModel):
    name: str
    type: RecordType
    value: str
    ttl: int
    details: Optional[Dict[str, Any]] = None


class LookupResponse(BaseModel):
    domain: str
    record_type: RecordType
    status: str  # NOERROR, NXDOMAIN, SERVFAIL, TIMEOUT, INVALID_DOMAIN, NO_RECORDS
    records: List[DNSRecordItem] = Field(default_factory=list)
    ttl: Optional[int] = None
    latency_ms: float
    cache_status: str  # HIT, MISS, BYPASS
    resolver: str
    source_type: str = "real"
    error_message: Optional[str] = None
    timestamp: datetime


class SimulateRequest(BaseModel):
    domain: str = Field(..., min_length=1, max_length=253)
    record_type: RecordType = RecordType.A
    mode: ResolutionMode = ResolutionMode.RECURSIVE


class SimulationStep(BaseModel):
    step_number: int
    source_node: str
    target_node: str
    source_label: str
    target_label: str
    message_type: str
    dns_flags: str
    query_or_response: str
    server_response: str
    simulated_latency_ms: float
    status: str  # success, referral, resolved
    explanation: str


class SimulateResponse(BaseModel):
    session_id: str
    domain: str
    record_type: RecordType
    mode: ResolutionMode
    source_type: str = "simulated"
    disclaimer: str
    total_simulated_latency_ms: float
    steps: List[SimulationStep]
    created_at: datetime


class CacheEntryResponse(BaseModel):
    domain: str
    record_type: RecordType
    records: List[DNSRecordItem]
    ttl_seconds: int
    remaining_ttl_seconds: int
    is_expired: bool
    created_at: datetime
    expires_at: datetime


class CacheStatsResponse(BaseModel):
    enabled: bool
    ttl_override: Optional[int] = None
    total_entries: int
    active_entries: int
    expired_entries: int
    hits: int
    misses: int
    hit_rate_percent: float


class CacheConfigRequest(BaseModel):
    enabled: Optional[bool] = None
    ttl_override: Optional[int] = Field(default=None, ge=1, le=86400)
    clear_ttl_override: bool = False


class CacheExpireRequest(BaseModel):
    domain: Optional[str] = None
    record_type: Optional[RecordType] = None


class CacheCompareResponse(BaseModel):
    domain: str
    record_type: RecordType
    uncached_lookup: LookupResponse
    cached_lookup: LookupResponse
    speedup_factor: Optional[float] = None
    latency_saved_ms: float


class FailureSimulationRequest(BaseModel):
    domain: str = Field(default="example.com", min_length=1, max_length=253)
    scenario: FailureScenario
    record_type: RecordType = RecordType.A


class FailureSimulationResponse(BaseModel):
    scenario: FailureScenario
    domain: str
    record_type: RecordType
    source_type: str = "simulated"
    response_status: str
    title: str
    summary: str
    why_it_failed: str
    user_consequence: str
    remediation: List[str]
    simulated_steps: List[SimulationStep]
    timestamp: datetime


class AnalyticsOverviewResponse(BaseModel):
    total_queries: int
    real_queries: int
    simulated_queries: int
    successful_queries: int
    failed_queries: int
    success_rate_percent: float
    avg_latency_ms: float
    cache_hits: int
    cache_misses: int
    cache_hit_rate_percent: float
    persistence_mode: str


class AnalyticsQueryItem(BaseModel):
    id: str
    domain: str
    record_type: str
    resolved_value: Optional[str]
    response_status: str
    latency_ms: float
    cache_status: str
    source_type: str
    resolver_used: Optional[str]
    created_at: datetime


class DomainCountItem(BaseModel):
    domain: str
    count: int
    avg_latency_ms: float


class RecordTypeCountItem(BaseModel):
    record_type: str
    count: int


class TimeSeriesPoint(BaseModel):
    bucket: str
    total: int
    success: int
    failed: int
    avg_latency_ms: float


class AnalyticsDistributionResponse(BaseModel):
    top_domains: List[DomainCountItem]
    record_types: List[RecordTypeCountItem]
    activity_over_time: List[TimeSeriesPoint]


class SettingsPayload(BaseModel):
    dns_resolver: str = "8.8.8.8"
    default_record_type: RecordType = RecordType.A
    cache_enabled: bool = True
    cache_ttl_override: Optional[int] = Field(default=None, ge=1, le=86400)
    simulation_speed_ms: int = Field(default=900, ge=200, le=3000)


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    database_connected: bool
    database_configured: bool = False
    database_error: Optional[str] = None
    persistence_mode: str
    default_resolver: str
    timestamp: datetime


class SignupRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=255)
    password: str = Field(..., min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=255)
    password: str = Field(..., min_length=1, max_length=128)


class SupabaseOAuthRequest(BaseModel):
    access_token: str = Field(..., min_length=10)


class UserResponse(BaseModel):
    id: str
    full_name: str
    email: str
    role: str
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_at: datetime
    user: UserResponse
