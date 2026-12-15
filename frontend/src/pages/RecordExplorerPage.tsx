import React, { useState } from "react";
import { FileSearch, Globe, Layers } from "lucide-react";
import { api } from "../lib/api";
import { Badge, statusToVariant } from "../components/Badge";
import type { LookupResponse, RecordType } from "../types/dns";

const RECORD_META: { type: RecordType; title: string; desc: string }[] = [
  { type: "A", title: "IPv4 Address", desc: "Maps a hostname to a 32-bit IPv4 address." },
  { type: "AAAA", title: "IPv6 Address", desc: "Maps a hostname to a 128-bit IPv6 address." },
  { type: "CNAME", title: "Canonical Name", desc: "Aliases one domain name to another target domain." },
  { type: "MX", title: "Mail Exchange", desc: "Specifies mail servers and priorities for a domain." },
  { type: "NS", title: "Nameserver", desc: "Delegates a DNS zone to authoritative nameservers." },
  { type: "TXT", title: "Text Record", desc: "Holds arbitrary text (SPF, DKIM, domain verification)." },
  { type: "SOA", title: "Start of Authority", desc: "Zone metadata: primary NS, admin email, serial, timers." },
  { type: "PTR", title: "Pointer (Reverse DNS)", desc: "Maps a public IP address back to a hostname." },
];

export const RecordExplorerPage: React.FC = () => {
  const [domain, setDomain] = useState("github.com");
  const [selectedType, setSelectedType] = useState<RecordType | "ALL">("ALL");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<LookupResponse[]>([]);

  const handleInspect = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const typesToQuery: RecordType[] =
        selectedType === "ALL"
          ? ["A", "AAAA", "CNAME", "MX", "NS", "TXT", "SOA"]
          : [selectedType];

      const responses = await Promise.all(
        typesToQuery.map((t) => api.lookup(domain, t))
      );
      setResults(responses);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">DNS Record Explorer</h1>
        <p className="mt-1 text-sm text-slate-500">
          Inspect all 8 standard DNS record types with structured record-specific metadata and TTLs.
        </p>
      </div>

      {/* Query Bar */}
      <form
        onSubmit={handleInspect}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col gap-3 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label className="block text-xs font-medium text-slate-600 mb-1.5">
            Target Domain {selectedType === "PTR" ? "(or Public IP)" : ""}
          </label>
          <div className="relative">
            <Globe className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="github.com"
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              required
            />
          </div>
        </div>

        <div className="sm:w-48">
          <label className="block text-xs font-medium text-slate-600 mb-1.5">Record Scope</label>
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value as RecordType | "ALL")}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          >
            <option value="ALL">All Forward Records</option>
            {RECORD_META.map((m) => (
              <option key={m.type} value={m.type}>
                {m.type} — {m.title}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        >
          <FileSearch className="h-4 w-4" />
          {loading ? "Inspecting..." : "Inspect Records"}
        </button>
      </form>

      {/* Results */}
      {results.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5 flex items-center gap-2">
            <Layers className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Inspected Records for {domain}
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Value / Details</th>
                  <th className="px-4 py-3 font-medium">TTL</th>
                  <th className="px-5 py-3 font-medium text-right">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {results.flatMap((res) =>
                  res.records.length > 0 ? (
                    res.records.map((rec, idx) => (
                      <tr key={`${res.record_type}-${idx}`} className="hover:bg-slate-50">
                        <td className="px-5 py-3">
                          <Badge variant="blue">{rec.type}</Badge>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={statusToVariant(res.status)}>{res.status}</Badge>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-mono text-xs text-slate-900 break-all">{rec.value}</div>
                          {rec.details && (
                            <div className="mt-1 text-[11px] text-slate-500 font-mono">
                              {Object.entries(rec.details)
                                .map(([k, v]) => `${k}: ${String(v)}`)
                                .join(" · ")}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600">{rec.ttl}s</td>
                        <td className="px-5 py-3 text-right font-mono text-xs text-slate-600">
                          {res.latency_ms} ms
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr key={res.record_type} className="bg-slate-50/40">
                      <td className="px-5 py-3">
                        <Badge variant="slate">{res.record_type}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={statusToVariant(res.status)}>{res.status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {res.error_message || "No records returned"}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-400">—</td>
                      <td className="px-5 py-3 text-right font-mono text-xs text-slate-500">
                        {res.latency_ms} ms
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Educational Reference Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {RECORD_META.map((item) => (
          <div
            key={item.type}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <Badge variant="blue">{item.type}</Badge>
              <span className="text-xs font-medium text-slate-500">{item.title}</span>
            </div>
            <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">{item.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
