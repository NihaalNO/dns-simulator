import React, { useEffect, useState } from "react";
import { BarChart3, CheckCircle2, Clock, Database, XCircle } from "lucide-react";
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

const PIE_COLORS = ["#2563eb", "#0ea5e9", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#64748b", "#ef4444"];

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
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Analytics Dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">
          Real query telemetry, latency trends, cache efficiency, and record type distribution from persisted records.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[
          { label: "Total Lookups", value: overview?.total_queries ?? 0, icon: BarChart3 },
          { label: "Successful (NOERROR)", value: overview?.successful_queries ?? 0, icon: CheckCircle2 },
          { label: "Failed Queries", value: overview?.failed_queries ?? 0, icon: XCircle },
          { label: "Avg Latency", value: `${overview?.avg_latency_ms ?? 0} ms`, icon: Clock },
          {
            label: "Cache Hits / Misses",
            value: `${overview?.cache_hits ?? 0} / ${overview?.cache_misses ?? 0}`,
            icon: Database,
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>{kpi.label}</span>
                <Icon className="h-4 w-4 text-blue-600" />
              </div>
              <div className="mt-2 text-xl font-bold text-slate-900">
                {loading ? "—" : kpi.value}
              </div>
            </div>
          );
        })}
      </div>

      {!loading && !hasData ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <BarChart3 className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">No Persisted Query Data Yet</h2>
          <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
            DomainFlow only displays analytics from real executed queries and simulations. Run a DNS lookup or simulation to populate these charts.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Top Queried Domains */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900 mb-4">
              Most Frequently Queried Domains
            </h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={distribution?.top_domains ?? []} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                  <YAxis dataKey="domain" type="category" width={130} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#2563eb" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Record Type Distribution */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900 mb-4">Record Type Distribution</h2>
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
                    label={({ name, percent }) =>
                      `${name} ${(percent * 100).toFixed(0)}%`
                    }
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
          <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900 mb-4">
              Query Activity Over Time (Success vs Failed)
            </h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={distribution?.activity_over_time ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="bucket" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="success"
                    stackId="1"
                    stroke="#10b981"
                    fill="#d1fae5"
                  />
                  <Area
                    type="monotone"
                    dataKey="failed"
                    stackId="1"
                    stroke="#ef4444"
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
