import React, { useEffect, useState } from "react";
import { Clock, Database, RefreshCw, Trash2, Zap } from "lucide-react";
import { api } from "../lib/api";
import { Badge, statusToVariant } from "../components/Badge";
import type { CacheCompareResponse, CacheEntry, CacheStats, RecordType } from "../types/dns";

export const CachePage: React.FC = () => {
  const [entries, setEntries] = useState<CacheEntry[]>([]);
  const [stats, setStats] = useState<CacheStats | null>(null);
  const [ttlInput, setTtlInput] = useState<string>("");
  const [compareDomain, setCompareDomain] = useState("github.com");
  const [compareType, setCompareType] = useState<RecordType>("A");
  const [comparison, setComparison] = useState<CacheCompareResponse | null>(null);
  const [comparing, setComparing] = useState(false);

  const loadCache = async () => {
    try {
      const [list, st] = await Promise.all([api.getCacheEntries(), api.getCacheStats()]);
      setEntries(list);
      setStats(st);
      if (st.ttl_override !== null) {
        setTtlInput(String(st.ttl_override));
      }
    } catch {
      // handled gracefully
    }
  };

  useEffect(() => {
    loadCache();
    const timer = setInterval(loadCache, 1500);
    return () => clearInterval(timer);
  }, []);

  const handleToggleCache = async () => {
    if (!stats) return;
    await api.configureCache({ enabled: !stats.enabled });
    await loadCache();
  };

  const handleApplyTtl = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(ttlInput, 10);
    if (!Number.isNaN(parsed) && parsed > 0) {
      await api.configureCache({ ttl_override: parsed });
    } else {
      await api.configureCache({ clear_ttl_override: true });
    }
    await loadCache();
  };

  const handleClear = async () => {
    await api.clearCache();
    await loadCache();
  };

  const handleExpireAll = async () => {
    await api.expireCache();
    await loadCache();
  };

  const handleCompare = async () => {
    setComparing(true);
    try {
      const res = await api.compareCache(compareDomain, compareType);
      setComparison(res);
      await loadCache();
    } finally {
      setComparing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b-2 border-[var(--color-ink)] pb-5">
        <div>
          <h1 className="text-3xl text-[var(--color-ink)]">DNS cache simulator</h1>
          <p className="mt-1.5 text-sm text-[var(--color-ink-2)]">
            Inspect backend DNS cache entries, configure TTL overrides, simulate expiration, and
            compare HIT vs MISS latency.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExpireAll}
            className="inline-flex items-center gap-1.5 border-2 border-[var(--color-ink)] bg-[var(--color-accent-2)] px-3.5 py-2 text-xs font-extrabold text-[var(--color-ink)] hover:bg-[var(--color-ink)] hover:text-[var(--color-paper)] transition-colors duration-100"
          >
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Simulate expiration</span>
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="wf-btn-secondary py-2 px-3.5 text-xs"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear cache</span>
          </button>
        </div>
      </div>

      {/* Cache Stats Strip */}
      <div className="grid grid-cols-2 gap-0 border-2 border-[var(--color-ink)] bg-[var(--color-paper-3)] lg:grid-cols-5">
        <div className="border-b-2 lg:border-b-0 border-r-2 border-[var(--color-ink)] p-4">
          <div className="text-xs text-[var(--color-muted)]">Cache status</div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <Badge variant={stats?.enabled ? "green" : "red"}>
              {stats?.enabled ? "Enabled" : "Disabled"}
            </Badge>
            <button
              type="button"
              onClick={handleToggleCache}
              className="text-xs font-extrabold text-[var(--color-ink)] underline underline-offset-4 hover:text-[var(--color-accent)]"
            >
              Toggle
            </button>
          </div>
        </div>

        <div className="border-b-2 lg:border-b-0 lg:border-r-2 border-[var(--color-ink)] p-4">
          <div className="text-xs text-[var(--color-muted)]">Active / total</div>
          <div className="mt-1.5 text-2xl font-extrabold text-[var(--color-ink)]">
            {stats?.active_entries ?? 0} / {stats?.total_entries ?? 0}
          </div>
        </div>

        <div className="border-b-2 sm:border-b-0 border-r-2 border-[var(--color-ink)] p-4">
          <div className="text-xs text-[var(--color-muted)]">Cache hits</div>
          <div className="mt-1.5 text-2xl font-extrabold text-[var(--color-accent)]">
            {stats?.hits ?? 0}
          </div>
        </div>

        <div className="border-r-2 border-[var(--color-ink)] p-4">
          <div className="text-xs text-[var(--color-muted)]">Cache misses</div>
          <div className="mt-1.5 text-2xl font-extrabold text-[var(--color-ink)]">
            {stats?.misses ?? 0}
          </div>
        </div>

        <div className="wf-plate border-0 p-4">
          <div className="text-xs text-[var(--color-rule)]">Hit rate</div>
          <div className="mt-1.5 wf-figure-amber text-2xl">
            {stats?.hit_rate_percent ?? 0}%
          </div>
        </div>
      </div>

      {/* TTL Configuration & Compare */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form onSubmit={handleApplyTtl} className="wf-card p-5 space-y-3">
          <h2 className="text-base text-[var(--color-ink)]">TTL override configuration</h2>
          <p className="text-xs text-[var(--color-ink-2)]">
            Set a custom TTL (seconds) for newly cached lookups, or leave blank to use upstream
            authoritative TTLs.
          </p>
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              max={86400}
              value={ttlInput}
              onChange={(e) => setTtlInput(e.target.value)}
              placeholder="Upstream TTL (default)"
              className="wf-input flex-1"
            />
            <button type="submit" className="wf-btn-primary shrink-0">
              Apply TTL
            </button>
          </div>
        </form>

        <div className="wf-card p-5 space-y-3">
          <h2 className="text-base text-[var(--color-ink)]">
            Compare uncached (MISS) vs cached (HIT)
          </h2>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={compareDomain}
              onChange={(e) => setCompareDomain(e.target.value)}
              className="wf-input flex-1 min-w-[160px]"
            />
            <select
              value={compareType}
              onChange={(e) => setCompareType(e.target.value as RecordType)}
              className="wf-input w-24 font-extrabold"
            >
              {["A", "AAAA", "MX", "NS", "TXT"].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleCompare}
              disabled={comparing}
              className="wf-btn-primary"
            >
              <Zap className="h-4 w-4" aria-hidden="true" />
              <span>{comparing ? "Benchmarking..." : "Compare"}</span>
            </button>
          </div>

          {comparison && (
            <div className="wf-band-ink grid grid-cols-3 gap-0 border-2 border-[var(--color-ink)] text-xs">
              <div className="border-r-2 border-[var(--color-ink-rule)] p-3">
                <div className="text-[var(--color-rule)]">Uncached</div>
                <div className="mt-1 text-base font-extrabold text-[var(--color-paper)]">
                  {comparison.uncached_lookup.latency_ms} ms
                </div>
              </div>
              <div className="border-r-2 border-[var(--color-ink-rule)] p-3">
                <div className="text-[var(--color-rule)]">Cached</div>
                <div className="mt-1 wf-figure-amber text-base">
                  {comparison.cached_lookup.latency_ms} ms
                </div>
              </div>
              <div className="p-3">
                <div className="text-[var(--color-rule)]">Saved</div>
                <div className="mt-1 wf-figure-amber text-base">
                  {comparison.latency_saved_ms} ms
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Cached Entries Table */}
      <div className="wf-card overflow-hidden">
        <div className="flex items-center justify-between border-b-2 border-[var(--color-ink)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
            <h2 className="text-sm text-[var(--color-ink)]">Backend DNS cache table</h2>
          </div>
          <button
            type="button"
            onClick={loadCache}
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--color-ink)] underline underline-offset-4 hover:text-[var(--color-accent)]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sync TTL</span>
          </button>
        </div>

        {entries.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--color-muted)]">
            Cache is currently empty. Run a DNS lookup or benchmark to populate entries.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="wf-table w-full text-left text-sm">
              <thead>
                <tr>
                  <th className="px-5 py-3">Domain</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Cached value</th>
                  <th className="px-4 py-3">Configured TTL</th>
                  <th className="px-4 py-3">Remaining TTL</th>
                  <th className="px-5 py-3 text-right">State</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={`${entry.domain}-${entry.record_type}`} className="hover:bg-[var(--color-paper)]">
                    <td className="px-5 py-3 text-xs font-extrabold text-[var(--color-ink)]">
                      {entry.domain}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="blue">{entry.record_type}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--color-ink-2)] max-w-xs truncate">
                      {entry.records[0]?.value || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--color-ink-2)]">
                      {entry.ttl_seconds}s
                    </td>
                    <td className="px-4 py-3 text-xs font-extrabold text-[var(--color-ink)]">
                      {entry.remaining_ttl_seconds}s
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Badge variant={statusToVariant(entry.is_expired ? "MISS" : "HIT")}>
                        {entry.is_expired ? "Expired" : "Active"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
