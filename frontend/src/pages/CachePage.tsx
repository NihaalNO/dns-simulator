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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">DNS Cache Simulator</h1>
          <p className="mt-1 text-sm text-slate-500">
            Inspect backend-persisted DNS cache entries, configure TTL overrides, simulate expiration, and compare HIT vs MISS latency.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleExpireAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 hover:bg-amber-100"
          >
            <Clock className="h-3.5 w-3.5" />
            Simulate Expiration
          </button>
          <button
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Cache
          </button>
        </div>
      </div>

      {/* Cache Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs text-slate-500">Cache Status</div>
          <div className="mt-2 flex items-center justify-between">
            <Badge variant={stats?.enabled ? "green" : "red"}>
              {stats?.enabled ? "ENABLED" : "DISABLED"}
            </Badge>
            <button
              onClick={handleToggleCache}
              className="text-xs font-medium text-blue-600 hover:underline"
            >
              Toggle
            </button>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs text-slate-500">Active / Total Entries</div>
          <div className="mt-1.5 text-xl font-bold text-slate-900">
            {stats?.active_entries ?? 0} / {stats?.total_entries ?? 0}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs text-slate-500">Cache Hits</div>
          <div className="mt-1.5 text-xl font-bold text-emerald-600">{stats?.hits ?? 0}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs text-slate-500">Cache Misses</div>
          <div className="mt-1.5 text-xl font-bold text-amber-600">{stats?.misses ?? 0}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs text-slate-500">Hit Rate</div>
          <div className="mt-1.5 text-xl font-bold text-blue-600">
            {stats?.hit_rate_percent ?? 0}%
          </div>
        </div>
      </div>

      {/* TTL Configuration & Compare */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleApplyTtl}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
        >
          <h2 className="text-sm font-semibold text-slate-900">TTL Override Configuration</h2>
          <p className="text-xs text-slate-500">
            Set a custom TTL (in seconds) for newly cached lookups, or leave blank to use upstream authoritative TTLs.
          </p>
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              max={86400}
              value={ttlInput}
              onChange={(e) => setTtlInput(e.target.value)}
              placeholder="Upstream TTL (default)"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Apply TTL
            </button>
          </div>
        </form>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Compare Uncached (MISS) vs Cached (HIT)
          </h2>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={compareDomain}
              onChange={(e) => setCompareDomain(e.target.value)}
              className="flex-1 min-w-[160px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={compareType}
              onChange={(e) => setCompareType(e.target.value as RecordType)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Zap className="h-4 w-4 text-amber-400" />
              {comparing ? "Benchmarking..." : "Compare"}
            </button>
          </div>

          {comparison && (
            <div className="grid grid-cols-3 gap-3 rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs">
              <div>
                <div className="text-slate-500">Uncached (BYPASS)</div>
                <div className="font-mono text-sm font-bold text-slate-900">
                  {comparison.uncached_lookup.latency_ms} ms
                </div>
              </div>
              <div>
                <div className="text-slate-500">Cached (HIT)</div>
                <div className="font-mono text-sm font-bold text-emerald-600">
                  {comparison.cached_lookup.latency_ms} ms
                </div>
              </div>
              <div>
                <div className="text-slate-500">Latency Saved</div>
                <div className="font-mono text-sm font-bold text-blue-600">
                  {comparison.latency_saved_ms} ms
                  {comparison.speedup_factor ? ` (${comparison.speedup_factor}x)` : ""}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Cached Entries Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-semibold text-slate-900">Backend DNS Cache Table</h2>
          </div>
          <button
            onClick={loadCache}
            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Live TTL Sync
          </button>
        </div>

        {entries.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Cache is currently empty. Run a DNS Lookup or Compare benchmark to populate entries.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 font-medium">Domain</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Cached Value</th>
                  <th className="px-4 py-3 font-medium">Configured TTL</th>
                  <th className="px-4 py-3 font-medium">Remaining TTL</th>
                  <th className="px-5 py-3 font-medium text-right">State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map((entry) => (
                  <tr key={`${entry.domain}-${entry.record_type}`} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-mono text-xs font-medium text-slate-900">
                      {entry.domain}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="blue">{entry.record_type}</Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 max-w-xs truncate">
                      {entry.records[0]?.value || "—"}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {entry.ttl_seconds}s
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                      {entry.remaining_ttl_seconds}s
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Badge variant={statusToVariant(entry.is_expired ? "MISS" : "HIT")}>
                        {entry.is_expired ? "EXPIRED" : "ACTIVE"}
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
