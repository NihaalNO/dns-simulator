import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, ArrowRight, GitBranch, Globe, Search, Zap } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../lib/api";
import { Badge, statusToVariant } from "../components/Badge";
import type {
  AnalyticsDistribution,
  AnalyticsOverview,
  AnalyticsQueryItem,
} from "../types/dns";

const QUICK_DOMAINS = ["google.com", "youtube.com", "github.com", "instagram.com"];

export const DashboardPage: React.FC = () => {
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [recentQueries, setRecentQueries] = useState<AnalyticsQueryItem[]>([]);
  const [distribution, setDistribution] = useState<AnalyticsDistribution | null>(null);
  const [loading, setLoading] = useState(true);
  const [quickLoading, setQuickLoading] = useState<string | null>(null);

  const loadDashboard = async () => {
    try {
      const [ov, rec, dist] = await Promise.all([
        api.getAnalyticsOverview(),
        api.getAnalyticsQueries(8),
        api.getAnalyticsDistribution(),
      ]);
      setOverview(ov);
      setRecentQueries(rec);
      setDistribution(dist);
    } catch {
      // handled gracefully by empty/offline UI
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleQuickLookup = async (domain: string) => {
    setQuickLoading(domain);
    try {
      await api.lookup(domain, "A");
      await loadDashboard();
    } finally {
      setQuickLoading(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b-2 border-[var(--color-ink)] pb-5">
        <div>
          <h1 className="text-3xl text-[var(--color-ink)]">Dashboard</h1>
          <p className="mt-1.5 text-sm text-[var(--color-ink-2)]">
            Live overview of your DNS lookups, cache performance, and protocol simulations.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 sm:justify-end sm:shrink-0">
          <Link to="/lookup" className="wf-btn-primary whitespace-nowrap">
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>New DNS lookup</span>
          </Link>
          <Link to="/visualizer" className="wf-btn-secondary whitespace-nowrap">
            <GitBranch className="h-4 w-4" aria-hidden="true" />
            <span>Open visualizer</span>
          </Link>
        </div>
      </div>

      {/* Quick Real Lookups */}
      <div className="wf-card p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--color-ink)]">
          <Zap className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
          <span>Run live DNS lookup:</span>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-0 border-2 border-[var(--color-ink)]">
          {QUICK_DOMAINS.map((domain, idx) => {
            const isLast = idx === QUICK_DOMAINS.length - 1;
            const rightBorderClass =
              idx % 2 === 0
                ? "border-r-2 border-[var(--color-ink)]"
                : !isLast
                ? "sm:border-r-2 sm:border-[var(--color-ink)]"
                : "";
            const bottomBorderClass =
              idx < 2 ? "border-b-2 sm:border-b-0 border-[var(--color-ink)]" : "";
            return (
              <button
                key={domain}
                type="button"
                onClick={() => handleQuickLookup(domain)}
                disabled={quickLoading !== null}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-extrabold text-[var(--color-ink)] bg-[var(--color-paper-3)] hover:bg-[var(--color-ink)] hover:text-[var(--color-paper)] disabled:opacity-50 transition-colors duration-100 whitespace-nowrap ${rightBorderClass} ${bottomBorderClass}`}
              >
                <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{quickLoading === domain ? "Resolving..." : domain}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="wf-plate p-5">
          <div className="text-xs font-medium text-[var(--color-rule)]">Total DNS queries</div>
          <div className="mt-2 wf-figure-amber text-3xl">
            {loading ? "—" : overview?.total_queries ?? 0}
          </div>
          <div className="mt-1.5 text-xs text-[var(--color-rule)]">
            {overview?.real_queries ?? 0} real / {overview?.simulated_queries ?? 0} simulated
          </div>
        </div>

        <div className="wf-card p-5">
          <div className="text-xs font-medium text-[var(--color-muted)]">Cache hit rate</div>
          <div className="mt-2 text-3xl font-extrabold text-[var(--color-accent)]">
            {loading ? "—" : `${overview?.cache_hit_rate_percent ?? 0}%`}
          </div>
          <div className="mt-1.5 text-xs text-[var(--color-ink-2)]">
            {overview?.cache_hits ?? 0} hits / {overview?.cache_misses ?? 0} misses
          </div>
        </div>

        <div className="wf-card p-5">
          <div className="text-xs font-medium text-[var(--color-muted)]">Avg latency</div>
          <div className="mt-2 text-3xl font-extrabold text-[var(--color-ink)]">
            {loading ? "—" : `${overview?.avg_latency_ms ?? 0} ms`}
          </div>
          <div className="mt-1.5 text-xs text-[var(--color-ink-2)]">Across recorded queries</div>
        </div>

        <div className="wf-card p-5">
          <div className="text-xs font-medium text-[var(--color-muted)]">Successful queries</div>
          <div className="mt-2 text-3xl font-extrabold text-[var(--color-ink)]">
            {loading ? "—" : `${overview?.success_rate_percent ?? 0}%`}
          </div>
          <div className="mt-1.5 text-xs text-[var(--color-ink-2)]">
            {overview?.successful_queries ?? 0} NOERROR responses
          </div>
        </div>
      </div>

      {/* Main Grid: Chart + Workflow */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 wf-card p-5">
          <div className="flex items-center justify-between border-b-2 border-[var(--color-ink)] pb-3 mb-4">
            <div>
              <h2 className="text-base text-[var(--color-ink)]">DNS query activity</h2>
              <p className="text-xs text-[var(--color-muted)] mt-0.5">
                Count of your recorded queries over time
              </p>
            </div>
            <Link
              to="/analytics"
              className="text-xs font-extrabold text-[var(--color-ink)] underline underline-offset-4 hover:text-[var(--color-accent)]"
            >
              Full analytics
            </Link>
          </div>

          {!distribution || distribution.activity_over_time.length === 0 ? (
            <div className="flex h-56 flex-col items-center justify-center border-2 border-dashed border-[var(--color-rule)] bg-[var(--color-paper)] text-center p-6">
              <Activity className="h-7 w-7 text-[var(--color-muted)] mb-2" aria-hidden="true" />
              <p className="text-sm font-extrabold text-[var(--color-ink)]">
                No query activity recorded yet
              </p>
              <p className="text-xs text-[var(--color-muted)] mt-1">
                Select a domain above or run a lookup to populate live metrics.
              </p>
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={distribution.activity_over_time}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" />
                  <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: "#475569" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#475569" }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="#2563eb"
                    strokeWidth={2.5}
                    fill="#dbeafe"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* DNS Workflow Overview */}
        <div className="wf-plate p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-base text-[var(--color-paper)]">DNS resolution sequence</h2>
            <p className="text-xs text-[var(--color-rule)] mt-1">
              Five hops behind a recursive domain lookup
            </p>
            <ol className="mt-4 space-y-2.5 text-xs">
              {[
                { step: "01", title: "Client / Browser", desc: "Sends recursive query (RD=1)" },
                { step: "02", title: "Recursive Resolver", desc: "Checks cache; queries Root on miss" },
                { step: "03", title: "Root DNS Server", desc: "Returns referral to TLD nameserver" },
                { step: "04", title: "TLD DNS Server", desc: "Returns referral to Authoritative NS" },
                { step: "05", title: "Authoritative Server", desc: "Returns signed IP and TTL" },
              ].map((item) => (
                <li
                  key={item.step}
                  className="flex items-start gap-3 border-b border-[var(--color-ink-rule)] pb-2 last:border-b-0"
                >
                  <span className="wf-figure-amber shrink-0">{item.step}</span>
                  <div>
                    <div className="font-extrabold text-[var(--color-paper)]">{item.title}</div>
                    <div className="text-[var(--color-rule)]">{item.desc}</div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <Link
            to="/visualizer"
            className="mt-5 inline-flex items-center justify-center gap-2 bg-[var(--color-accent)] border-2 border-[var(--color-accent)] px-3.5 py-2.5 text-xs font-extrabold text-[var(--color-accent-ink)] hover:bg-[var(--color-paper)] hover:text-[var(--color-ink)] hover:border-[var(--color-paper)] transition-colors duration-100"
          >
            <span>Launch topology</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Recent DNS Queries */}
      <div className="wf-card overflow-hidden">
        <div className="flex items-center justify-between border-b-2 border-[var(--color-ink)] px-5 py-3.5">
          <h2 className="text-base text-[var(--color-ink)]">Recent DNS queries</h2>
          <span className="text-xs text-[var(--color-muted)]">Latest 8 recorded operations</span>
        </div>

        {recentQueries.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--color-muted)]">
            No DNS queries recorded yet. Run a lookup or simulation to see results here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="wf-table w-full text-left text-sm">
              <thead>
                <tr>
                  <th className="px-5 py-3">Domain</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Resolved value</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Cache</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-5 py-3 text-right">Latency</th>
                </tr>
              </thead>
              <tbody>
                {recentQueries.map((q) => (
                  <tr key={q.id} className="hover:bg-[var(--color-paper)]">
                    <td className="px-5 py-3 text-xs font-extrabold text-[var(--color-ink)]">
                      {q.domain}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="blue">{q.record_type}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--color-ink-2)] max-w-xs truncate">
                      {q.resolved_value || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusToVariant(q.response_status)}>
                        {q.response_status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusToVariant(q.cache_status)}>{q.cache_status}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusToVariant(q.source_type)}>
                        {q.source_type === "real" ? "Live DNS" : "Simulated"}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-right text-xs font-extrabold text-[var(--color-ink)]">
                      {q.latency_ms} ms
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
