import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, ArrowRight, Search } from "lucide-react";
import { api } from "../../lib/api";
import { ProtectedLink } from "../RouteGuards";
import { useAuth } from "../../context/AuthContext";
import type { LookupResponse, RecordType } from "../../types/dns";

const EXAMPLE_DOMAINS = ["google.com", "youtube.com", "github.com", "instagram.com"];
const RECORD_TYPES: RecordType[] = ["A", "AAAA", "CNAME", "MX", "NS", "TXT", "SOA"];

export const HeroSection: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [domain, setDomain] = useState("github.com");
  const [recordType, setRecordType] = useState<RecordType>("A");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<LookupResponse | null>(null);
  const [offlineError, setOfflineError] = useState<string | null>(null);

  const runLookup = async (targetDomain = domain, targetType = recordType) => {
    setDomain(targetDomain);
    setRecordType(targetType);
    if (!user) {
      navigate("/login", { state: { from: { pathname: "/lookup" } } });
      return;
    }
    setLoading(true);
    setOfflineError(null);
    try {
      const data = await api.lookup(targetDomain, targetType);
      setResult(data);
    } catch {
      setResult(null);
      setOfflineError(
        "Backend API offline at localhost:8000. Start FastAPI to run live DNS queries."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      data-enter
      className="border-b-2 border-[var(--color-ink)] bg-[var(--color-paper)]"
    >
      <div className="wf-container py-12 lg:py-16">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left Banner Column (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            <h1 className="text-[var(--color-ink)]">
              Every domain has a journey.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[var(--color-ink-2)]">
              Trace recursive DNS queries, inspect live resolver TTLs, and test protocol failures in
              one networking laboratory.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <ProtectedLink to="/visualizer" className="wf-btn-primary">
                <span>Explore DNS visualizer</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </ProtectedLink>
              <ProtectedLink to="/lookup" className="wf-btn-secondary">
                <span>Try live lookup</span>
              </ProtectedLink>
            </div>

            {/* Signage Specification Strip */}
            <div className="grid grid-cols-3 gap-0 border-2 border-[var(--color-ink)] bg-[var(--color-paper-3)] max-w-lg">
              <div className="border-r-2 border-[var(--color-ink)] p-3">
                <div className="text-xs font-medium text-[var(--color-muted)]">Record types</div>
                <div className="mt-1 text-lg font-extrabold text-[var(--color-ink)]">8</div>
              </div>
              <div className="border-r-2 border-[var(--color-ink)] p-3">
                <div className="text-xs font-medium text-[var(--color-muted)]">Resolution</div>
                <div className="mt-1 text-lg font-extrabold text-[var(--color-ink)]">2 modes</div>
              </div>
              <div className="p-3">
                <div className="text-xs font-medium text-[var(--color-muted)]">Resolver</div>
                <div className="mt-1 text-lg font-extrabold text-[var(--color-accent)]">
                  8.8.8.8
                </div>
              </div>
            </div>
          </div>

          {/* Right Signature: Live DNS Departure Board (5 cols) */}
          <div className="lg:col-span-5">
            <div className="wf-plate">
              <div className="flex items-center justify-between border-b-2 border-[var(--color-ink-rule)] px-4 py-3">
                <span className="text-xs font-medium text-[var(--color-paper)]">
                  Live DNS lookup board
                </span>
                <span className="bg-[var(--color-accent)] px-2 py-0.5 text-xs font-extrabold text-[var(--color-accent-ink)]">
                  {recordType}
                </span>
              </div>

              <div className="p-4 space-y-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runLookup();
                  }}
                  className="space-y-2.5"
                >
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={domain}
                      onChange={(e) => setDomain(e.target.value)}
                      aria-label="Domain name"
                      placeholder="example.com"
                      className="min-w-0 flex-1 border-2 border-[var(--color-paper)] bg-[var(--color-paper-3)] px-3 py-2 text-sm text-[var(--color-ink)]"
                      required
                    />
                    <select
                      value={recordType}
                      onChange={(e) => setRecordType(e.target.value as RecordType)}
                      aria-label="DNS record type"
                      className="border-2 border-[var(--color-paper)] bg-[var(--color-paper-3)] px-2.5 py-2 text-xs font-extrabold text-[var(--color-ink)]"
                    >
                      {RECORD_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full inline-flex items-center justify-center gap-2 bg-[var(--color-accent)] border-2 border-[var(--color-accent)] px-4 py-2.5 text-sm font-extrabold text-[var(--color-accent-ink)] transition-colors duration-100 hover:bg-[var(--color-paper)] hover:text-[var(--color-ink)] hover:border-[var(--color-paper)] disabled:opacity-60"
                  >
                    <Search className="h-4 w-4" aria-hidden="true" />
                    <span>{loading ? "Resolving..." : "Resolve domain"}</span>
                  </button>
                </form>

                {/* Square Choice Cells */}
                <div className="grid grid-cols-2 gap-0 border-2 border-[var(--color-ink-rule)]">
                  {EXAMPLE_DOMAINS.map((preset, idx) => {
                    const active = domain === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => runLookup(preset, recordType)}
                        className={`px-3 py-2 text-left text-xs font-medium transition-colors duration-100 ${
                          idx % 2 === 0 ? "border-r-2 border-[var(--color-ink-rule)]" : ""
                        } ${idx < 2 ? "border-b-2 border-[var(--color-ink-rule)]" : ""} ${
                          active
                            ? "bg-[var(--color-accent)] text-[var(--color-accent-ink)] font-extrabold"
                            : "bg-transparent text-[var(--color-paper)] hover:bg-[var(--color-ink-2)]"
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>

                {/* Live Output Table */}
                {offlineError ? (
                  <div className="flex items-start gap-2.5 border-2 border-[var(--color-accent-2)] p-3 text-xs text-[var(--color-accent-2)]">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{offlineError}</span>
                  </div>
                ) : result ? (
                  <div className="border-t-2 border-[var(--color-ink-rule)] pt-3 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-[var(--color-paper)]">
                        {result.domain}
                      </span>
                      <span className="wf-figure-amber">{result.latency_ms} ms</span>
                    </div>

                    {result.error_message ? (
                      <div className="bg-[var(--color-accent-2)] px-3 py-2 font-extrabold text-[var(--color-ink)]">
                        {result.status}: {result.error_message}
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {result.records.slice(0, 3).map((rec, i) => (
                          <div
                            key={i}
                            className="flex items-center justify-between border-b border-[var(--color-ink-rule)] pb-1.5"
                          >
                            <span className="text-[var(--color-paper)] truncate mr-3">
                              {rec.value}
                            </span>
                            <span className="wf-figure-amber shrink-0">{rec.ttl}s</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[var(--color-rule)] pt-1">
                      <span>Status {result.status}</span>
                      <span>Cache {result.cache_status}</span>
                    </div>
                  </div>
                ) : (
                  <div className="border-t-2 border-[var(--color-ink-rule)] pt-3 text-xs text-[var(--color-rule)]">
                    Select a domain cell or resolve to inspect live DNS records.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
