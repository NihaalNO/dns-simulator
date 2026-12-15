export type RecordType = "A" | "AAAA" | "CNAME" | "MX" | "NS" | "TXT" | "SOA" | "PTR";
export type ResolutionMode = "recursive" | "iterative";
export type FailureScenario =
  | "dns_timeout"
  | "unavailable_resolver"
  | "nxdomain"
  | "servfail"
  | "expired_cache"
  | "misconfigured_domain";

export interface DNSRecordItem {
  name: string;
  type: RecordType;
  value: string;
  ttl: number;
  details?: Record<string, unknown> | null;
}

export interface LookupResponse {
  domain: string;
  record_type: RecordType;
  status: string;
  records: DNSRecordItem[];
  ttl: number | null;
  latency_ms: number;
  cache_status: "HIT" | "MISS" | "BYPASS";
  resolver: string;
  source_type: "real" | "simulated";
  error_message?: string | null;
  timestamp: string;
}

export interface SimulationStep {
  step_number: number;
  source_node: string;
  target_node: string;
  source_label: string;
  target_label: string;
  message_type: string;
  dns_flags: string;
  query_or_response: string;
  server_response: string;
  simulated_latency_ms: number;
  status: string;
  explanation: string;
}

export interface SimulateResponse {
  session_id: string;
  domain: string;
  record_type: RecordType;
  mode: ResolutionMode;
  source_type: "simulated";
  disclaimer: string;
  total_simulated_latency_ms: number;
  steps: SimulationStep[];
  created_at: string;
}

export interface CacheEntry {
  domain: string;
  record_type: RecordType;
  records: DNSRecordItem[];
  ttl_seconds: number;
  remaining_ttl_seconds: number;
  is_expired: boolean;
  created_at: string;
  expires_at: string;
}

export interface CacheStats {
  enabled: boolean;
  ttl_override: number | null;
  total_entries: number;
  active_entries: number;
  expired_entries: number;
  hits: number;
  misses: number;
  hit_rate_percent: number;
}

export interface CacheCompareResponse {
  domain: string;
  record_type: RecordType;
  uncached_lookup: LookupResponse;
  cached_lookup: LookupResponse;
  speedup_factor: number | null;
  latency_saved_ms: number;
}

export interface FailureSimulationResponse {
  scenario: FailureScenario;
  domain: string;
  record_type: RecordType;
  source_type: "simulated";
  response_status: string;
  title: string;
  summary: string;
  why_it_failed: string;
  user_consequence: string;
  remediation: string[];
  simulated_steps: SimulationStep[];
  timestamp: string;
}

export interface AnalyticsOverview {
  total_queries: number;
  real_queries: number;
  simulated_queries: number;
  successful_queries: number;
  failed_queries: number;
  success_rate_percent: number;
  avg_latency_ms: number;
  cache_hits: number;
  cache_misses: number;
  cache_hit_rate_percent: number;
  persistence_mode: string;
}

export interface AnalyticsQueryItem {
  id: string;
  domain: string;
  record_type: string;
  resolved_value: string | null;
  response_status: string;
  latency_ms: number;
  cache_status: string;
  source_type: "real" | "simulated";
  resolver_used: string | null;
  created_at: string;
}

export interface AnalyticsDistribution {
  top_domains: { domain: string; count: number; avg_latency_ms: number }[];
  record_types: { record_type: string; count: number }[];
  activity_over_time: {
    bucket: string;
    total: number;
    success: number;
    failed: number;
    avg_latency_ms: number;
  }[];
}

export interface AppSettings {
  dns_resolver: string;
  default_record_type: RecordType;
  cache_enabled: boolean;
  cache_ttl_override: number | null;
  simulation_speed_ms: number;
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  database_connected: boolean;
  persistence_mode: "postgresql" | "local_memory";
  default_resolver: string;
  timestamp: string;
}

export interface AuthUser {
  id: string;
  full_name: string;
  email: string;
  role: string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  expires_at: string;
  user: AuthUser;
}
