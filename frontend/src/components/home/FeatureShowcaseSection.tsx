import React from "react";
import { ArrowRight } from "lucide-react";
import { ProtectedLink } from "../RouteGuards";

const MODULES = [
  {
    code: "01",
    title: "DNS Resolution Visualizer",
    summary: "Understand recursive and iterative DNS resolution across six network stations.",
    detail: "Recursive (RD=1) and iterative (RD=0) playback",
    to: "/visualizer",
    action: "Open visualizer",
  },
  {
    code: "02",
    title: "Live DNS Lookup",
    summary: "Inspect real DNS records, authoritative TTLs, and resolver latency.",
    detail: "Google, Cloudflare, Quad9, OpenDNS",
    to: "/lookup",
    action: "Open lookup",
  },
  {
    code: "03",
    title: "DNS Cache Laboratory",
    summary: "Explore TTL countdowns, cache hits, misses, and manual expiration.",
    detail: "Backend TTL store with live benchmark",
    to: "/cache",
    action: "Open cache lab",
  },
  {
    code: "04",
    title: "DNS Failure Simulator",
    summary: "Understand NXDOMAIN, SERVFAIL, and timeout scenarios safely in isolation.",
    detail: "6 isolated protocol failure modes",
    to: "/failures",
    action: "Simulate failures",
  },
  {
    code: "05",
    title: "DNS Record Explorer",
    summary: "Investigate A, AAAA, MX, CNAME, NS, TXT, SOA, and PTR records.",
    detail: "Parsed priority, serial, and zone timers",
    to: "/records",
    action: "Explore records",
  },
  {
    code: "06",
    title: "Network Analytics",
    summary: "Examine query performance, hit rates, and domain distribution.",
    detail: "Backed by persisted query telemetry",
    to: "/analytics",
    action: "View analytics",
  },
];

export const FeatureShowcaseSection: React.FC = () => {
  return (
    <section className="border-b-2 border-[var(--color-ink)] bg-[var(--color-paper-2)]">
      <div className="wf-container py-16 lg:py-20">
        <div className="max-w-2xl space-y-3">
          <h2 className="text-3xl text-[var(--color-ink)] sm:text-4xl">
            Six modules on one protocol board.
          </h2>
          <p className="text-sm leading-relaxed text-[var(--color-ink-2)]">
            Every route separates live network measurements from educational protocol simulations.
          </p>
        </div>

        {/* Wayfind Status-as-Rows Board */}
        <div className="mt-10 border-2 border-[var(--color-ink)] bg-[var(--color-paper-3)]">
          <div className="hidden md:grid md:grid-cols-12 border-b-2 border-[var(--color-ink)] px-5 py-3 text-xs font-medium text-[var(--color-muted)]">
            <div className="col-span-1">Line</div>
            <div className="col-span-3">Module</div>
            <div className="col-span-5">Scope</div>
            <div className="col-span-3 text-right">Route</div>
          </div>

          <div className="divide-y divide-[var(--color-rule)]">
            {MODULES.map((mod) => (
              <ProtectedLink
                key={mod.code}
                to={mod.to}
                className="group grid grid-cols-1 gap-3 px-5 py-5 md:grid-cols-12 md:items-center transition-colors duration-100 hover:bg-[var(--color-paper)]"
              >
                <div className="md:col-span-1">
                  <span className="inline-block border-2 border-[var(--color-ink)] bg-[var(--color-ink)] px-2 py-0.5 text-xs font-extrabold text-[var(--color-accent-2)]">
                    {mod.code}
                  </span>
                </div>

                <div className="md:col-span-3">
                  <div className="text-base font-extrabold text-[var(--color-ink)] group-hover:text-[var(--color-accent)] transition-colors duration-100">
                    {mod.title}
                  </div>
                  <div className="mt-0.5 text-xs text-[var(--color-muted)]">{mod.detail}</div>
                </div>

                <div className="md:col-span-5 text-sm text-[var(--color-ink-2)] leading-relaxed">
                  {mod.summary}
                </div>

                <div className="md:col-span-3 flex md:justify-end">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--color-ink)] underline underline-offset-4 group-hover:text-[var(--color-accent)]">
                    <span>{mod.action}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
              </ProtectedLink>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
