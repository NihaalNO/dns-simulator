import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, ShieldAlert, Wrench } from "lucide-react";
import { api } from "../lib/api";
import { Badge, statusToVariant } from "../components/Badge";
import type { FailureScenario, FailureSimulationResponse, RecordType } from "../types/dns";

const SCENARIOS: { id: FailureScenario; label: string; desc: string }[] = [
  { id: "dns_timeout", label: "DNS Timeout", desc: "Upstream server drops UDP/53 packets." },
  {
    id: "unavailable_resolver",
    label: "Unavailable Resolver",
    desc: "Local stub cannot reach configured recursive resolver.",
  },
  { id: "nxdomain", label: "NXDOMAIN Response", desc: "Domain does not exist in authoritative zone." },
  { id: "servfail", label: "SERVFAIL Response", desc: "DNSSEC validation failure or lame delegation." },
  { id: "expired_cache", label: "Expired Cache (TTL=0)", desc: "Stale cache entry forces upstream lookup." },
  {
    id: "misconfigured_domain",
    label: "Misconfigured Domain",
    desc: "Circular CNAME loop or missing apex A/AAAA record.",
  },
];

export const FailureSimulatorPage: React.FC = () => {
  const [domain, setDomain] = useState("instagram.com");
  const [scenario, setScenario] = useState<FailureScenario>("dns_timeout");
  const [recordType, setRecordType] = useState<RecordType>("A");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<FailureSimulationResponse | null>(null);

  const handleSimulate = async () => {
    setLoading(true);
    try {
      const res = await api.simulateFailure(domain, scenario, recordType);
      setResult(res);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            DNS Failure Simulator
          </h1>
          <Badge variant="purple">Isolated Simulation</Badge>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          Safely simulate common DNS failure modes to understand root causes, browser symptoms, and remediation steps without affecting live DNS lookups.
        </p>
      </div>

      {/* Scenario Selector */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SCENARIOS.map((s) => {
          const active = scenario === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setScenario(s.id)}
              className={`rounded-xl border p-4 text-left transition-all ${
                active
                  ? "border-blue-600 bg-blue-50/60 ring-2 ring-blue-500/20"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900">{s.label}</span>
                <AlertTriangle
                  className={`h-4 w-4 ${active ? "text-blue-600" : "text-slate-400"}`}
                />
              </div>
              <p className="mt-1.5 text-xs text-slate-600">{s.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Run Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-medium text-slate-600 mb-1">Target Domain</label>
          <input
            type="text"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="w-32">
          <label className="block text-xs font-medium text-slate-600 mb-1">Record Type</label>
          <select
            value={recordType}
            onChange={(e) => setRecordType(e.target.value as RecordType)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {["A", "AAAA", "CNAME", "MX", "NS", "TXT"].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={handleSimulate}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-5 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60"
        >
          <ShieldAlert className="h-4 w-4" />
          {loading ? "Simulating..." : "Run Failure Simulation"}
        </button>
      </div>

      {/* Simulation Output */}
      {result && (
        <div className="space-y-4">
          <div className="rounded-xl border border-rose-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{result.title}</h2>
                <p className="text-sm text-slate-600 mt-0.5">{result.summary}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="purple">SIMULATED</Badge>
                <Badge variant={statusToVariant(result.response_status)}>
                  {result.response_status}
                </Badge>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Why Resolution Failed
                </div>
                <p className="mt-2 text-xs text-slate-700 leading-relaxed">
                  {result.why_it_failed}
                </p>
              </div>

              <div className="rounded-lg bg-rose-50/70 border border-rose-200 p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-rose-700">
                  User / Browser Consequence
                </div>
                <p className="mt-2 text-xs text-rose-900 leading-relaxed">
                  {result.user_consequence}
                </p>
              </div>
            </div>

            <div className="rounded-lg bg-emerald-50/60 border border-emerald-200 p-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-800">
                <Wrench className="h-3.5 w-3.5" />
                Troubleshooting & Remediation
              </div>
              <ul className="mt-2 space-y-1.5 text-xs text-emerald-900">
                {result.remediation.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
