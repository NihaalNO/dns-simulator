import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock,
  Database,
  GitBranch,
  Globe,
  Search,
  Zap,
} from "lucide-react";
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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            Live overview of DNS lookups, cache performance, and protocol simulations.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/lookup"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 transition-colors"
          >
            <Search className="h-4 w-4" />
            New DNS Lookup
          </Link>
          <Link
            to="/visualizer"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <GitBranch className="h-4 w-4 text-blue-600" />
            Open Visualizer
          </Link>
        </div>
      </div>

      {/* Quick Real Lookups */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <Zap className="h-4 w-4 text-blue-600" />
            <span>Run a live DNS lookup for popular domains:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {QUICK_DOMAINS.map((domain) => (
              <button
                key={domain}
                onClick={() => handleQuickLookup(domain)}
                disabled={quickLoading !== null}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50 transition-colors"
              >
                <Globe className="h-3.5 w-3.5" />
                {quickLoading === domain ? "Resolving..." : domain}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Total DNS Queries",
            value: loading ? "—" : String(overview?.total_queries ?? 0),
            sub: `${overview?.real_queries ?? 0} real · ${overview?.simulated_queries ?? 0} simulated`,
            icon: Activity,
          },
          {
            label: "Cache Hit Rate",
            value: loading ? "—" : `${overview?.cache_hit_rate_percent ?? 0}%`,
            sub: `${overview?.cache_hits ?? 0} hits · ${overview?.cache_misses ?? 0} misses`,
            icon: Database,
          },
          {
            label: "Avg Resolution Latency",
            value: loading ? "—" : `${overview?.avg_latency_ms ?? 0} ms`,
            sub: "Across recorded queries",
            icon: Clock,
          },
          {
            label: "Successful Queries",
            value: loading ? "—" : `${overview?.success_rate_percent ?? 0}%`,
            sub: `${overview?.successful_queries ?? 0} NOERROR responses`,
            icon: CheckCircle2,
          },
        ].map((card, idx) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04 }}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  {card.label}
                </span>
                <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 text-2xl font-bold text-slate-900">{card.value}</div>
              <div className="mt-1 text-xs text-slate-500">{card.sub}</div>
            </motion.div>
          );
        })}
      </div>

      {/* Main Grid: Chart + Workflow */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">DNS Query Activity</h2>
              <p className="text-xs text-slate-500">
                Real-time count of recorded queries over time (no synthetic data)
              </p>
            </div>
            <Link to="/analytics" className="text-xs font-medium text-blue-600 hover:underline">
              Full Analytics →
            </Link>
          </div>

          {!distribution || distribution.activity_over_time.length === 0 ? (
            <div className="flex h-56 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 text-center p-6">
              <Activity className="h-8 w-8 text-slate-400 mb-2" />
              <p className="text-sm font-medium text-slate-700">No query activity recorded yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Click a quick domain above or run a lookup to populate live metrics.
              </p>
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={distribution.activity_over_time}>
                  <defs>
                    <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="bucket" tick={{ fontSize: 12, fill: "#64748b" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#64748b" }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="#2563eb"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorTotal)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* DNS Workflow Overview */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">DNS Resolution Workflow</h2>
            <p className="text-xs text-slate-500 mt-1">
              How a browser resolves a domain name via recursive delegation
            </p>
            <ol className="mt-4 space-y-3 text-xs">
              {[
                { step: "1", title: "Client / Browser", desc: "Sends recursive query (RD=1) to resolver" },
                { step: "2", title: "Recursive Resolver", desc: "Checks cache; queries Root if missed" },
                { step: "3", title: "Root DNS Server", desc: "Returns referral to TLD nameserver" },
                { step: "4", title: "TLD DNS Server", desc: "Returns referral to Authoritative NS" },
                { step: "5", title: "Authoritative Server", desc: "Returns final IP & TTL; resolver caches it" },
              ].map((item) => (
                <li key={item.step} className="flex items-start gap-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[11px] font-semibold text-blue-700 border border-blue-200">
                    {item.step}
                  </span>
                  <div>
                    <div className="font-medium text-slate-800">{item.title}</div>
                    <div className="text-slate-500">{item.desc}</div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <Link
            to="/visualizer"
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors"
          >
            Launch Interactive Topology
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Recent DNS Queries */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">Recent DNS Queries</h2>
          <span className="text-xs text-slate-500">Latest 8 recorded operations</span>
        </div>

        {recentQueries.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No DNS queries recorded yet. Run a lookup or simulation to see results here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 font-medium">Domain</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Resolved Value</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Cache</th>
                  <th className="px-4 py-3 font-medium">Source</th>
                  <th className="px-5 py-3 font-medium text-right">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentQueries.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono text-xs font-medium text-slate-900">
                      {q.domain}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="blue">{q.record_type}</Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 max-w-xs truncate">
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
                    <td className="px-5 py-3 text-right font-mono text-xs text-slate-600">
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
