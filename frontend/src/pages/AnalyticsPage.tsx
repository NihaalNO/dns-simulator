import React, { useEffect, useState } from "react";
import { BarChart3 } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../lib/api";
import type { AnalyticsDistribution, AnalyticsOverview } from "../types/dns";

const PIE_COLORS = ["#2563eb", "#161a26", "#0891b2", "#d97706", "#059669", "#dc2626", "#475569", "#1d4ed8"];

export const AnalyticsPage: React.FC = () => {
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [distribution, setDistribution] = useState<AnalyticsDistribution | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.getAnalyticsOverview(), api.getAnalyticsDistribution()])
      .then(([ov, dist]) => {
        setOverview(ov);
        setDistribution(dist);
      })
      .finally(() => setLoading(false));
  }, []);

  const hasData = (overview?.total_queries ?? 0) > 0;

  return (
    <div className="space-y-6">
      <div className="border-b-2 border-[var(--color-ink)] pb-5">
        <h1 className="text-3xl text-[var(--color-ink)]">Analytics dashboard</h1>
        <p className="mt-1.5 text-sm text-[var(--color-ink-2)]">
          Query telemetry, latency trends, cache efficiency, and record type distribution from your
          persisted records.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-0 border-2 border-[var(--color-ink)] bg-[var(--color-paper-3)] lg:grid-cols-5">
        <div className="wf-plate border-0 border-b-2 lg:border-b-0 border-r-2 border-[var(--color-ink)] p-4">
          <div className="text-xs text-[var(--color-rule)]">Total lookups</div>
          <div className="mt-1.5 wf-figure-amber text-2xl">
            {loading ? "—" : overview?.total_queries ?? 0}
          </div>
        </div>
        <div className="border-b-2 lg:border-b-0 lg:border-r-2 border-[var(--color-ink)] p-4">
          <div className="text-xs text-[var(--color-muted)]">Successful (NOERROR)</div>
          <div className="mt-1.5 text-2xl font-extrabold text-[var(--color-ink)]">
            {loading ? "—" : overview?.successful_queries ?? 0}
          </div>
        </div>
        <div className="border-b-2 sm:border-b-0 border-r-2 border-[var(--color-ink)] p-4">
          <div className="text-xs text-[var(--color-muted)]">Failed queries</div>
          <div className="mt-1.5 text-2xl font-extrabold text-rose-700">
            {loading ? "—" : overview?.failed_queries ?? 0}
          </div>
        </div>
        <div className="border-r-2 border-[var(--color-ink)] p-4">
          <div className="text-xs text-[var(--color-muted)]">Avg latency</div>
          <div className="mt-1.5 text-2xl font-extrabold text-[var(--color-ink)]">
            {loading ? "—" : `${overview?.avg_latency_ms ?? 0} ms`}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[var(--color-muted)]">Cache hits / misses</div>
          <div className="mt-1.5 text-2xl font-extrabold text-[var(--color-accent)]">
            {loading ? "—" : `${overview?.cache_hits ?? 0} / ${overview?.cache_misses ?? 0}`}
          </div>
        </div>
      </div>

      {!loading && !hasData ? (
        <div className="wf-card p-12 text-center">
          <BarChart3 className="mx-auto h-10 w-10 text-[var(--color-muted)]" aria-hidden="true" />
          <h2 className="mt-3 text-lg text-[var(--color-ink)]">No persisted query data yet</h2>
          <p className="mt-1.5 text-sm text-[var(--color-ink-2)] max-w-md mx-auto">
            DomainFlow displays analytics strictly from your executed queries and simulations. Run
            a DNS lookup or simulation to populate these charts.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Top Queried Domains */}
          <div className="wf-card p-5">
            <h2 className="text-base text-[var(--color-ink)] border-b-2 border-[var(--color-ink)] pb-2.5 mb-4">
              Most frequently queried domains
            </h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={distribution?.top_domains ?? []} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#475569" }} />
                  <YAxis dataKey="domain" type="category" width={130} tick={{ fontSize: 11, fill: "#161a26" }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#2563eb" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Record Type Distribution */}
          <div className="wf-card p-5">
            <h2 className="text-base text-[var(--color-ink)] border-b-2 border-[var(--color-ink)] pb-2.5 mb-4">
              Record type distribution
            </h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={distribution?.record_types ?? []}
                    dataKey="count"
                    nameKey="record_type"
                    cx="50%"
                    cy="50%"
                    outerRadius={88}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  >
                    {(distribution?.record_types ?? []).map((_, index) => (
                      <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Activity Over Time */}
          <div className="lg:col-span-2 wf-card p-5">
            <h2 className="text-base text-[var(--color-ink)] border-b-2 border-[var(--color-ink)] pb-2.5 mb-4">
              Query activity over time (success vs failed)
            </h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={distribution?.activity_over_time ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" />
                  <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: "#475569" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#475569" }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="success"
                    stackId="1"
                    stroke="#2563eb"
                    fill="#dbeafe"
                  />
                  <Area
                    type="monotone"
                    dataKey="failed"
                    stackId="1"
                    stroke="#dc2626"
                    fill="#fee2e2"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
