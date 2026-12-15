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
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between border-b-2 border-[var(--color-ink)] pb-5">
        <div>
          <h1 className="text-3xl text-[var(--color-ink)]">DNS lookup engine</h1>
          <p className="mt-1.5 text-sm text-[var(--color-ink-2)]">
            Execute real DNS queries against public recursive resolvers and inspect returned records,
            TTLs, and latency.
          </p>
        </div>
        <Badge variant="blue">Live DNS via dnspython</Badge>
      </div>

      {/* Query Form */}
      <form onSubmit={handleSubmit} className="wf-card p-5 space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-5">
            <label className="block text-xs font-extrabold text-[var(--color-ink)] mb-1.5">
              Domain name {recordType === "PTR" ? "(or public IP)" : ""}
            </label>
            <div className="relative">
              <Globe className="absolute left-3 top-2.5 h-4 w-4 text-[var(--color-muted)]" aria-hidden="true" />
              <input
                type="text"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder={recordType === "PTR" ? "8.8.8.8" : "example.com"}
                className="wf-input pl-9"
                required
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-extrabold text-[var(--color-ink)] mb-1.5">
              Record type
            </label>
            <select
              value={recordType}
              onChange={(e) => setRecordType(e.target.value as RecordType)}
              className="wf-input font-extrabold"
            >
              {RECORD_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-extrabold text-[var(--color-ink)] mb-1.5">
              Recursive resolver
            </label>
            <select
              value={resolver}
              onChange={(e) => setResolver(e.target.value)}
              className="wf-input"
            >
              {RESOLVERS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 flex items-end">
            <button type="submit" disabled={loading} className="wf-btn-primary w-full">
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>{loading ? "Resolving..." : "Lookup"}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-rule)] pt-3">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--color-ink-2)] cursor-pointer">
            <input
              type="checkbox"
              checked={bypassCache}
              onChange={(e) => setBypassCache(e.target.checked)}
              className="h-4 w-4 border-2 border-[var(--color-ink)] accent-[var(--color-accent)]"
            />
            <span>Bypass backend cache (force live upstream query)</span>
          </label>
          <div className="flex flex-wrap gap-0 border-2 border-[var(--color-ink)] text-xs">
            {["google.com", "youtube.com", "github.com", "instagram.com"].map((preset, idx, arr) => (
              <button
                key={preset}
                type="button"
                onClick={() => setDomain(preset)}
                className={`px-2.5 py-1 font-medium text-[var(--color-ink)] hover:bg-[var(--color-ink)] hover:text-[var(--color-paper)] transition-colors duration-100 ${
                  idx < arr.length - 1 ? "border-r-2 border-[var(--color-ink)]" : ""
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
      </form>

      {apiError && (
        <div className="flex items-start gap-3 border-2 border-[var(--color-ink)] bg-rose-100 p-4 text-sm text-[var(--color-ink)]">
          <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <div className="font-extrabold">Request error</div>
            <div className="text-xs mt-0.5">{apiError}</div>
          </div>
        </div>
      )}

      {result && (
        <div className="space-y-4">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 gap-0 border-2 border-[var(--color-ink)] bg-[var(--color-paper-3)] md:grid-cols-4">
            <div className="border-b-2 md:border-b-0 border-r-2 border-[var(--color-ink)] p-4">
              <div className="text-xs text-[var(--color-muted)]">Response status</div>
              <div className="mt-2 flex items-center gap-2">
                {result.status === "NOERROR" ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-rose-700" aria-hidden="true" />
                )}
                <Badge variant={statusToVariant(result.status)}>{result.status}</Badge>
              </div>
            </div>

            <div className="border-b-2 md:border-b-0 md:border-r-2 border-[var(--color-ink)] p-4">
              <div className="text-xs text-[var(--color-muted)]">Execution latency</div>
              <div className="mt-2 flex items-center gap-1.5 text-lg font-extrabold text-[var(--color-ink)]">
                <Clock className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
                <span>{result.latency_ms} ms</span>
              </div>
            </div>

            <div className="border-r-2 border-[var(--color-ink)] p-4">
              <div className="text-xs text-[var(--color-muted)]">Cache status</div>
              <div className="mt-2">
                <Badge variant={statusToVariant(result.cache_status)}>{result.cache_status}</Badge>
              </div>
            </div>

            <div className="p-4">
              <div className="text-xs text-[var(--color-muted)]">Resolver</div>
              <div className="mt-2 flex items-center gap-1.5 text-xs font-extrabold text-[var(--color-ink)] truncate">
                <Server className="h-3.5 w-3.5 text-[var(--color-muted)] shrink-0" aria-hidden="true" />
                <span>{result.resolver}</span>
              </div>
            </div>
          </div>

          {result.error_message ? (
            <div className="border-2 border-[var(--color-ink)] bg-[var(--color-accent-2)] p-4 text-sm text-[var(--color-ink)]">
              <div className="font-extrabold">{result.status}</div>
              <p className="mt-1 text-xs">{result.error_message}</p>
            </div>
          ) : (
            <div className="wf-card overflow-hidden">
              <div className="border-b-2 border-[var(--color-ink)] px-5 py-3.5 flex items-center justify-between">
                <h2 className="text-sm text-[var(--color-ink)]">
                  Returned {result.record_type} records ({result.records.length})
                </h2>
                <span className="text-xs text-[var(--color-muted)]">Source: Live DNS</span>
              </div>
              <div className="overflow-x-auto">
                <table className="wf-table w-full text-left text-sm">
                  <thead>
                    <tr>
                      <th className="px-5 py-3">Name</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Value</th>
                      <th className="px-5 py-3 text-right">TTL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.records.map((rec, idx) => (
                      <tr key={idx} className="hover:bg-[var(--color-paper)]">
                        <td className="px-5 py-3 text-xs text-[var(--color-ink-2)]">{rec.name}</td>
                        <td className="px-4 py-3">
                          <Badge variant="blue">{rec.type}</Badge>
                        </td>
                        <td className="px-4 py-3 text-xs font-extrabold text-[var(--color-ink)] break-all">
                          {rec.value}
                        </td>
                        <td className="px-5 py-3 text-right text-xs font-extrabold text-[var(--color-ink)]">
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
