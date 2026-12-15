import React, { useState } from "react";
import { AlertCircle, CheckCircle2, Clock, Globe, Search, Server } from "lucide-react";
import { api } from "../lib/api";
import { Badge, statusToVariant } from "../components/Badge";
import type { LookupResponse, RecordType } from "../types/dns";

const RECORD_TYPES: RecordType[] = ["A", "AAAA", "CNAME", "MX", "NS", "TXT", "SOA", "PTR"];
const RESOLVERS = [
  { label: "Google Public DNS (8.8.8.8)", value: "8.8.8.8" },
  { label: "Cloudflare DNS (1.1.1.1)", value: "1.1.1.1" },
  { label: "Quad9 DNS (9.9.9.9)", value: "9.9.9.9" },
  { label: "OpenDNS (208.67.222.222)", value: "208.67.222.222" },
];

export const LookupPage: React.FC = () => {
  const [domain, setDomain] = useState("google.com");
  const [recordType, setRecordType] = useState<RecordType>("A");
  const [resolver, setResolver] = useState("8.8.8.8");
  const [bypassCache, setBypassCache] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<LookupResponse | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setApiError(null);
    try {
      const data = await api.lookup(domain, recordType, resolver, bypassCache);
      setResult(data);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Failed to perform DNS lookup");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">DNS Lookup Engine</h1>
          <Badge variant="blue">Live DNS via dnspython</Badge>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          Execute real DNS queries against public recursive resolvers and inspect returned records, TTLs, and latency.
        </p>
      </div>

      {/* Query Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Domain Name {recordType === "PTR" ? "(or Public IP)" : ""}
            </label>
            <div className="relative">
              <Globe className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder={recordType === "PTR" ? "8.8.8.8" : "example.com"}
                className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                required
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Record Type</label>
            <select
              value={recordType}
              onChange={(e) => setRecordType(e.target.value as RecordType)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              {RECORD_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Recursive Resolver
            </label>
            <select
              value={resolver}
              onChange={(e) => setResolver(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              {RESOLVERS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 flex items-end">
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
            >
              <Search className="h-4 w-4" />
              {loading ? "Resolving..." : "Lookup"}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={bypassCache}
              onChange={(e) => setBypassCache(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            Bypass DomainFlow backend cache (force live upstream query)
          </label>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {["google.com", "youtube.com", "github.com", "instagram.com"].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setDomain(preset)}
                className="rounded-md bg-slate-100 px-2 py-1 text-slate-600 hover:bg-slate-200"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
      </form>

      {apiError && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <div className="font-semibold">Request Error</div>
            <div className="text-xs mt-0.5">{apiError}</div>
          </div>
        </div>
      )}

      {result && (
        <div className="space-y-4">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs text-slate-500">Response Status</div>
              <div className="mt-1.5 flex items-center gap-2">
                {result.status === "NOERROR" ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-rose-600" />
                )}
                <Badge variant={statusToVariant(result.status)}>{result.status}</Badge>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs text-slate-500">Execution Latency</div>
              <div className="mt-1.5 flex items-center gap-1.5 text-lg font-semibold text-slate-900">
                <Clock className="h-4 w-4 text-blue-600" />
                {result.latency_ms} ms
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs text-slate-500">Cache Status</div>
              <div className="mt-1.5">
                <Badge variant={statusToVariant(result.cache_status)}>{result.cache_status}</Badge>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs text-slate-500">Resolver</div>
              <div className="mt-1.5 flex items-center gap-1.5 text-xs font-mono text-slate-800 truncate">
                <Server className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                {result.resolver}
              </div>
            </div>
          </div>

          {/* Error or Records Table */}
          {result.error_message ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <div className="font-semibold">{result.status}</div>
              <p className="mt-1 text-xs">{result.error_message}</p>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <div className="border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  Returned {result.record_type} Records ({result.records.length})
                </h2>
                <span className="text-xs text-slate-500">
                  Source: Live DNS Resolution
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-3 font-medium">Name</th>
                      <th className="px-4 py-3 font-medium">Type</th>
                      <th className="px-4 py-3 font-medium">Value</th>
                      <th className="px-5 py-3 font-medium text-right">TTL (s)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.records.map((rec, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="px-5 py-3 font-mono text-xs text-slate-700">{rec.name}</td>
                        <td className="px-4 py-3">
                          <Badge variant="blue">{rec.type}</Badge>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-900 break-all">
                          {rec.value}
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-xs text-slate-600">
                          {rec.ttl}s
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
