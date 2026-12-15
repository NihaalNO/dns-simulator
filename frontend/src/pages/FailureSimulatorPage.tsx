import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, ShieldAlert, Wrench } from "lucide-react";
import { api } from "../lib/api";
import { Badge, statusToVariant } from "../components/Badge";
import type { FailureScenario, FailureSimulationResponse, RecordType } from "../types/dns";

const SCENARIOS: { id: FailureScenario; label: string; desc: string }[] = [
  { id: "dns_timeout", label: "DNS timeout", desc: "Upstream server drops UDP/53 packets." },
  {
    id: "unavailable_resolver",
    label: "Unavailable resolver",
    desc: "Local stub cannot reach configured recursive resolver.",
  },
  { id: "nxdomain", label: "NXDOMAIN response", desc: "Domain does not exist in authoritative zone." },
  { id: "servfail", label: "SERVFAIL response", desc: "DNSSEC validation failure or lame delegation." },
  { id: "expired_cache", label: "Expired cache (TTL=0)", desc: "Stale cache entry forces upstream lookup." },
  {
    id: "misconfigured_domain",
    label: "Misconfigured domain",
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
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between border-b-2 border-[var(--color-ink)] pb-5">
        <div>
          <h1 className="text-3xl text-[var(--color-ink)]">DNS failure simulator</h1>
          <p className="mt-1.5 text-sm text-[var(--color-ink-2)]">
            Simulate common DNS failure modes in isolation to study root causes, browser symptoms,
            and remediation steps.
          </p>
        </div>
        <Badge variant="purple">Isolated simulation</Badge>
      </div>

      {/* Scenario Selector Cells */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SCENARIOS.map((s) => {
          const active = scenario === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setScenario(s.id)}
              className={`border-2 border-[var(--color-ink)] p-4 text-left transition-colors duration-100 ${
                active
                  ? "bg-[var(--color-ink)] text-[var(--color-paper)]"
                  : "bg-[var(--color-paper-3)] text-[var(--color-ink)] hover:bg-[var(--color-paper)]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-extrabold">{s.label}</span>
                <AlertTriangle
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-[var(--color-accent-2)]" : "text-[var(--color-muted)]"
                  }`}
                  aria-hidden="true"
                />
              </div>
              <p
                className={`mt-1.5 text-xs ${
                  active ? "text-[var(--color-rule)]" : "text-[var(--color-ink-2)]"
                }`}
              >
                {s.desc}
              </p>
            </button>
          );
        })}
      </div>

      {/* Run Bar */}
      <div className="wf-card p-5 flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-extrabold text-[var(--color-ink)] mb-1.5">
            Target domain
          </label>
          <input
            type="text"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            className="wf-input"
          />
        </div>
        <div className="w-32">
          <label className="block text-xs font-extrabold text-[var(--color-ink)] mb-1.5">
            Record type
          </label>
          <select
            value={recordType}
            onChange={(e) => setRecordType(e.target.value as RecordType)}
            className="wf-input font-extrabold"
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
          className="wf-btn-primary"
        >
          <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          <span>{loading ? "Simulating..." : "Run failure simulation"}</span>
        </button>
      </div>

      {/* Simulation Output */}
      {result && (
        <div className="wf-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[var(--color-ink)] pb-4">
            <div>
              <h2 className="text-xl text-[var(--color-ink)]">{result.title}</h2>
              <p className="text-sm text-[var(--color-ink-2)] mt-1">{result.summary}</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="purple">Simulated</Badge>
              <Badge variant={statusToVariant(result.response_status)}>
                {result.response_status}
              </Badge>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="border-2 border-[var(--color-ink)] bg-[var(--color-paper)] p-4">
              <div className="text-xs font-extrabold text-[var(--color-ink)]">
                Why resolution failed
              </div>
              <p className="mt-2 text-xs text-[var(--color-ink-2)] leading-relaxed">
                {result.why_it_failed}
              </p>
            </div>

            <div className="border-2 border-[var(--color-ink)] bg-rose-100 p-4">
              <div className="text-xs font-extrabold text-[var(--color-ink)]">
                User / browser consequence
              </div>
              <p className="mt-2 text-xs text-[var(--color-ink)] leading-relaxed">
                {result.user_consequence}
              </p>
            </div>
          </div>

          <div className="wf-plate p-4">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--color-accent-2)]">
              <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Troubleshooting and remediation</span>
            </div>
            <ul className="mt-3 space-y-2 text-xs text-[var(--color-paper)]">
              {result.remediation.map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2
                    className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--color-accent-2)]"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
