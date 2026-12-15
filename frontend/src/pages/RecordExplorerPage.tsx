import React, { useState } from "react";
import { FileSearch, Globe, Layers } from "lucide-react";
import { api } from "../lib/api";
import { Badge, statusToVariant } from "../components/Badge";
import type { LookupResponse, RecordType } from "../types/dns";

const RECORD_META: { type: RecordType; title: string; desc: string }[] = [
  { type: "A", title: "IPv4 address", desc: "Maps a hostname to a 32-bit IPv4 address." },
  { type: "AAAA", title: "IPv6 address", desc: "Maps a hostname to a 128-bit IPv6 address." },
  { type: "CNAME", title: "Canonical name", desc: "Aliases one domain name to another target domain." },
  { type: "MX", title: "Mail exchange", desc: "Specifies mail servers and priorities for a domain." },
  { type: "NS", title: "Nameserver", desc: "Delegates a DNS zone to authoritative nameservers." },
  { type: "TXT", title: "Text record", desc: "Holds arbitrary text (SPF, DKIM, domain verification)." },
  { type: "SOA", title: "Start of authority", desc: "Zone metadata: primary NS, admin email, serial, timers." },
  { type: "PTR", title: "Pointer (reverse DNS)", desc: "Maps a public IP address back to a hostname." },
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
      <div className="border-b-2 border-[var(--color-ink)] pb-5">
        <h1 className="text-3xl text-[var(--color-ink)]">DNS record explorer</h1>
        <p className="mt-1.5 text-sm text-[var(--color-ink-2)]">
          Inspect all 8 standard DNS record types with structured record-specific metadata and TTLs.
        </p>
      </div>

      {/* Query Bar */}
      <form
        onSubmit={handleInspect}
        className="wf-card p-5 flex flex-col gap-3 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label className="block text-xs font-extrabold text-[var(--color-ink)] mb-1.5">
            Target domain {selectedType === "PTR" ? "(or public IP)" : ""}
          </label>
          <div className="relative">
            <Globe className="absolute left-3 top-2.5 h-4 w-4 text-[var(--color-muted)]" aria-hidden="true" />
            <input
              type="text"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="github.com"
              className="wf-input pl-9"
              required
            />
          </div>
        </div>

        <div className="sm:w-56">
          <label className="block text-xs font-extrabold text-[var(--color-ink)] mb-1.5">
            Record scope
          </label>
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value as RecordType | "ALL")}
            className="wf-input"
          >
            <option value="ALL">All forward records</option>
            {RECORD_META.map((m) => (
              <option key={m.type} value={m.type}>
                {m.type} — {m.title}
              </option>
            ))}
          </select>
        </div>

        <button type="submit" disabled={loading} className="wf-btn-primary">
          <FileSearch className="h-4 w-4" aria-hidden="true" />
          <span>{loading ? "Inspecting..." : "Inspect records"}</span>
        </button>
      </form>

      {/* Results */}
      {results.length > 0 && (
        <div className="wf-card overflow-hidden">
          <div className="border-b-2 border-[var(--color-ink)] px-5 py-3.5 flex items-center gap-2">
            <Layers className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
            <h2 className="text-sm text-[var(--color-ink)]">Inspected records for {domain}</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="wf-table w-full text-left text-sm">
              <thead>
                <tr>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Value / details</th>
                  <th className="px-4 py-3">TTL</th>
                  <th className="px-5 py-3 text-right">Latency</th>
                </tr>
              </thead>
              <tbody>
                {results.flatMap((res) =>
                  res.records.length > 0 ? (
                    res.records.map((rec, idx) => (
                      <tr key={`${res.record_type}-${idx}`} className="hover:bg-[var(--color-paper)]">
                        <td className="px-5 py-3">
                          <Badge variant="blue">{rec.type}</Badge>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={statusToVariant(res.status)}>{res.status}</Badge>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-xs font-extrabold text-[var(--color-ink)] break-all">
                            {rec.value}
                          </div>
                          {rec.details && (
                            <div className="mt-1 text-[11px] text-[var(--color-muted)]">
                              {Object.entries(rec.details)
                                .map(([k, v]) => `${k}: ${String(v)}`)
                                .join(" / ")}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs font-extrabold text-[var(--color-ink)]">
                          {rec.ttl}s
                        </td>
                        <td className="px-5 py-3 text-right text-xs text-[var(--color-ink-2)]">
                          {res.latency_ms} ms
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr key={res.record_type} className="bg-[var(--color-paper)]">
                      <td className="px-5 py-3">
                        <Badge variant="slate">{res.record_type}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={statusToVariant(res.status)}>{res.status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--color-muted)]">
                        {res.error_message || "No records returned"}
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--color-muted)]">—</td>
                      <td className="px-5 py-3 text-right text-xs text-[var(--color-muted)]">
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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {RECORD_META.map((item) => (
          <div key={item.type} className="wf-card p-4">
            <div className="flex items-center justify-between gap-2">
              <Badge variant="blue">{item.type}</Badge>
              <span className="text-xs font-extrabold text-[var(--color-ink)]">{item.title}</span>
            </div>
            <p className="mt-2.5 text-xs text-[var(--color-ink-2)] leading-relaxed">{item.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
