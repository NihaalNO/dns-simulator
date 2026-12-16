import type {
  AnalyticsDistribution,
  AnalyticsOverview,
  AnalyticsQueryItem,
  AppSettings,
  AuthResponse,
  AuthUser,
  CacheCompareResponse,
  CacheEntry,
  CacheStats,
  FailureScenario,
  FailureSimulationResponse,
  HealthResponse,
  LookupResponse,
  RecordType,
  ResolutionMode,
  SimulateResponse,
} from "../types/dns";

export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ||
  "http://localhost:8000";

export const AUTH_TOKEN_KEY = "domainflow_token";
export const UNAUTHORIZED_EVENT = "domainflow:unauthorized";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  const authHeader: Record<string, string> = token
    ? { Authorization: `Bearer ${token}` }
    : {};

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...authHeader,
      ...(init?.headers || {}),
    },
  });

  if (
    res.status === 401 &&
    !path.startsWith("/api/auth/login") &&
    !path.startsWith("/api/auth/signup") &&
    !path.startsWith("/api/auth/oauth/")
  ) {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
  }

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) {
        detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
      }
    } catch {
      // ignore JSON parse error
    }
    throw new Error(detail);
  }

  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<HealthResponse>("/api/health"),

  lookup: (domain: string, type: RecordType, resolver?: string, bypassCache = false) => {
    const params = new URLSearchParams({
      domain,
      type,
      bypass_cache: String(bypassCache),
    });
    if (resolver) params.set("resolver", resolver);
    return request<LookupResponse>(`/api/dns/lookup?${params.toString()}`);
  },

  simulate: (domain: string, recordType: RecordType, mode: ResolutionMode) =>
    request<SimulateResponse>("/api/dns/simulate", {
      method: "POST",
      body: JSON.stringify({ domain, record_type: recordType, mode }),
    }),

  getCacheEntries: () => request<CacheEntry[]>("/api/dns/cache"),
  clearCache: () => request<{ cleared_entries: number; message: string }>("/api/dns/cache", { method: "DELETE" }),
  getCacheStats: () => request<CacheStats>("/api/dns/cache/stats"),
  configureCache: (payload: {
    enabled?: boolean;
    ttl_override?: number | null;
    clear_ttl_override?: boolean;
  }) =>
    request<CacheStats>("/api/dns/cache/configure", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  expireCache: (domain?: string, recordType?: RecordType) =>
    request<{ expired_entries: number; message: string }>("/api/dns/cache/expire", {
      method: "POST",
      body: JSON.stringify({ domain: domain || null, record_type: recordType || null }),
    }),
  compareCache: (domain: string, type: RecordType) => {
    const params = new URLSearchParams({ domain, type });
    return request<CacheCompareResponse>(`/api/dns/cache/compare?${params.toString()}`, {
      method: "POST",
    });
  },

  simulateFailure: (domain: string, scenario: FailureScenario, recordType: RecordType) =>
    request<FailureSimulationResponse>("/api/dns/failure-simulation", {
      method: "POST",
      body: JSON.stringify({ domain, scenario, record_type: recordType }),
    }),

  getAnalyticsOverview: () => request<AnalyticsOverview>("/api/analytics/overview"),
  getAnalyticsQueries: (limit = 50, sourceType?: string) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (sourceType) params.set("source_type", sourceType);
    return request<AnalyticsQueryItem[]>(`/api/analytics/queries?${params.toString()}`);
  },
  getAnalyticsDistribution: () => request<AnalyticsDistribution>("/api/analytics/distribution"),

  getSettings: () => request<AppSettings>("/api/settings"),
  updateSettings: (payload: AppSettings) =>
    request<AppSettings>("/api/settings", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  signup: (fullName: string, email: string, password: string) =>
    request<AuthResponse>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({ full_name: fullName, email, password }),
    }),

  login: (email: string, password: string) =>
    request<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  exchangeSupabaseOAuth: (accessToken: string) =>
    request<AuthResponse>("/api/auth/oauth/supabase", {
      method: "POST",
      body: JSON.stringify({ access_token: accessToken }),
    }),

  getMe: (token: string) =>
    request<AuthUser>("/api/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    }),

  logout: (token: string) =>
    request<{ message: string }>("/api/auth/logout", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    }),
};
