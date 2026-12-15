import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, ArrowRight, Trash2, Zap } from "lucide-react";
import { api } from "../../lib/api";
import { ProtectedLink } from "../RouteGuards";
import { useAuth } from "../../context/AuthContext";
import type { CacheCompareResponse, CacheEntry } from "../../types/dns";

export const CacheDemoSection: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [domain, setDomain] = useState("github.com");
  const [comparison, setComparison] = useState<CacheCompareResponse | null>(null);
  const [cacheEntries, setCacheEntries] = useState<CacheEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [offlineError, setOfflineError] = useState<string | null>(null);

  const refreshEntries = async () => {
    if (!user) return;
    try {
      const list = await api.getCacheEntries();
      setCacheEntries(list);
      setOfflineError(null);
    } catch {
      // backend may be offline during static preview
    }
  };

  useEffect(() => {
    if (!user) return;
    refreshEntries();
    const timer = setInterval(refreshEntries, 2000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const runComparison = async () => {
    if (!user) {
      navigate("/login", { state: { from: { pathname: "/cache" } } });
      return;
    }
    setLoading(true);
    setOfflineError(null);
    try {
      const res = await api.compareCache(domain, "A");
      setComparison(res);
      await refreshEntries();
    } catch {
      setOfflineError(
        "Backend cache API is offline. Start FastAPI on port 8000 to run this benchmark."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleClear = async () => {
    if (!user) {
      navigate("/login", { state: { from: { pathname: "/cache" } } });
      return;
    }
    setClearing(true);
    try {
      await api.clearCache();
      setComparison(null);
      await refreshEntries();
    } catch {
      setOfflineError("Backend cache API is offline.");
    } finally {
      setClearing(false);
    }
  };

  const activeEntry = cacheEntries.find(
    (e) => e.domain === domain.toLowerCase() && e.record_type === "A"
  );

  return (
    <section className="border-b-2 border-[var(--color-ink)] bg-[var(--color-paper)]">
      <div className="wf-container py-16 lg:py-20">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left Controls */}
          <div className="lg:col-span-5 space-y-5">
            <h2 className="text-3xl text-[var(--color-ink)] sm:text-4xl">
              Compare uncached lookup against cached response.
            </h2>
            <p className="text-sm leading-relaxed text-[var(--color-ink-2)]">
              The first request misses the backend cache and queries the upstream resolver. The
              second request reads directly from the TTL store.
            </p>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                aria-label="Benchmark domain"
                className="w-48 border-2 border-[var(--color-ink)] bg-[var(--color-paper-3)] px-3 py-2.5 text-sm text-[var(--color-ink)]"
              />
              <button
                type="button"
                onClick={runComparison}
                disabled={loading}
                className="wf-btn-primary disabled:opacity-60"
              >
                <Zap className="h-4 w-4" aria-hidden="true" />
                <span>{loading ? "Benchmarking..." : "Run cache test"}</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                disabled={clearing}
                className="wf-btn-secondary"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Clear cache</span>
              </button>
            </div>

            <div>
              <ProtectedLink
                to="/cache"
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--color-ink)] underline underline-offset-4 hover:text-[var(--color-accent)]"
              >
                <span>Open full cache laboratory</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </ProtectedLink>
            </div>
          </div>

          {/* Right Departure Board Comparison */}
          <div className="lg:col-span-7 space-y-4">
            {offlineError && (
              <div className="flex items-start gap-2.5 border-2 border-[var(--color-ink)] bg-[var(--color-accent-2)] p-3.5 text-xs font-medium text-[var(--color-ink)]">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{offlineError}</span>
              </div>
            )}

            <div className="wf-band-ink border-2 border-[var(--color-ink)]">
              <div className="grid grid-cols-1 sm:grid-cols-2">
                <div className="border-b-2 sm:border-b-0 sm:border-r-2 border-[var(--color-ink-rule)] p-6 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--color-rule)]">First request</span>
                    <span className="bg-[var(--color-accent-2)] px-2 py-0.5 font-extrabold text-[var(--color-ink)]">
                      CACHE MISS
                    </span>
                  </div>
                  <div className="wf-figure-amber text-3xl">
                    {comparison ? `${comparison.uncached_lookup.latency_ms} ms` : "— ms"}
                  </div>
                  <p className="text-xs text-[var(--color-rule)]">
                    {comparison
                      ? `Resolver ${comparison.uncached_lookup.resolver} answered ${comparison.domain}`
                      : "Upstream resolver lookup"}
                  </p>
                </div>

                <div className="p-6 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--color-rule)]">Second request</span>
                    <span className="bg-[var(--color-accent)] px-2 py-0.5 font-extrabold text-[var(--color-accent-ink)]">
                      CACHE HIT
                    </span>
                  </div>
                  <div className="wf-figure-amber text-3xl">
                    {comparison ? `${comparison.cached_lookup.latency_ms} ms` : "— ms"}
                  </div>
                  <p className="text-xs text-[var(--color-rule)]">
                    {comparison
                      ? `Saved ${comparison.latency_saved_ms} ms${
                          comparison.speedup_factor ? ` (${comparison.speedup_factor}x faster)` : ""
                        }`
                      : "Served from backend TTL cache"}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-[var(--color-ink-rule)] px-6 py-3 text-xs text-[var(--color-rule)]">
                <span>
                  {activeEntry
                    ? `Entry ${activeEntry.domain} (${activeEntry.records[0]?.value ?? ""})`
                    : `No active entry for ${domain}`}
                </span>
                <span className="wf-figure-amber">
                  {activeEntry
                    ? `TTL ${activeEntry.remaining_ttl_seconds}s / ${activeEntry.ttl_seconds}s`
                    : `${cacheEntries.length} cached entries`}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
