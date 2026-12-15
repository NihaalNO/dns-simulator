import React, { useEffect, useMemo, useState } from "react";
import { ProtectedLink } from "../RouteGuards";
import {
  Background,
  Edge,
  MarkerType,
  Node,
  Position,
  ReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Globe,
  Laptop,
  Layers,
  Pause,
  Play,
  Server,
} from "lucide-react";

interface HopSpec {
  id: string;
  title: string;
  role: string;
  address: string;
  x: number;
  y: number;
  icon: React.ComponentType<{ className?: string }>;
  packet: string;
  explanation: string;
}

const HOPS: HopSpec[] = [
  {
    id: "client",
    title: "Client / Browser",
    role: "Stub resolver",
    address: "Local OS cache",
    x: 20,
    y: 120,
    icon: Laptop,
    packet: "Query: github.com IN A (RD=1)",
    explanation:
      "The browser checks its local cache and sends a single recursive query (RD=1) to the recursive resolver.",
  },
  {
    id: "resolver",
    title: "Recursive Resolver",
    role: "8.8.8.8 resolver",
    address: "Iterative engine",
    x: 230,
    y: 120,
    icon: Server,
    packet: "Cache MISS -> Iterative delegation",
    explanation:
      "On a cache miss, the recursive resolver performs iterative queries (RD=0) on the client's behalf.",
  },
  {
    id: "root",
    title: "Root DNS Server",
    role: "Root zone (.)",
    address: "a.root-servers.net",
    x: 450,
    y: 15,
    icon: Globe,
    packet: "Referral: .com NS -> a.gtld-servers.net",
    explanation:
      "Root nameservers direct the resolver to the authoritative Top-Level Domain (TLD) servers for .com.",
  },
  {
    id: "tld",
    title: "TLD DNS Server",
    role: ".com registry",
    address: "a.gtld-servers.net",
    x: 450,
    y: 120,
    icon: Layers,
    packet: "Referral: github.com NS -> dns1.p08.nsone.net",
    explanation:
      "The .com TLD server returns the authoritative nameserver delegation for github.com.",
  },
  {
    id: "authoritative",
    title: "Authoritative DNS",
    role: "Zone authority",
    address: "AA=1 NOERROR",
    x: 450,
    y: 225,
    icon: Database,
    packet: "Answer: 140.82.121.4 (TTL 60s)",
    explanation:
      "The authoritative server holds the official DNS zone and returns the IPv4 address with its TTL.",
  },
  {
    id: "ip_response",
    title: "IP Response",
    role: "Connection ready",
    address: "140.82.121.4:443",
    x: 680,
    y: 120,
    icon: CheckCircle2,
    packet: "TCP + TLS handshake initiated",
    explanation:
      "The recursive resolver caches the record for 60s and delivers the final IP address back to the browser.",
  },
];

const SEQUENCE = [
  { from: "client", to: "resolver", label: "1. Recursive query (RD=1)" },
  { from: "resolver", to: "root", label: "2. Query root (.)" },
  { from: "resolver", to: "tld", label: "3. Query .com TLD" },
  { from: "resolver", to: "authoritative", label: "4. Query authoritative" },
  { from: "authoritative", to: "ip_response", label: "5. Final IP returned" },
];

export const ResolutionFlowSection: React.FC = () => {
  const [activeHopIndex, setActiveHopIndex] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setActiveHopIndex((prev) => (prev + 1) % SEQUENCE.length);
    }, 2200);
    return () => clearInterval(timer);
  }, [playing]);

  const currentEdge = SEQUENCE[activeHopIndex];
  const selectedHop = HOPS.find((h) => h.id === currentEdge.to) ?? HOPS[0];

  const nodes: Node[] = useMemo(
    () =>
      HOPS.map((hop) => {
        const Icon = hop.icon;
        const isTarget = currentEdge.to === hop.id;
        const isSource = currentEdge.from === hop.id;

        return {
          id: hop.id,
          position: { x: hop.x, y: hop.y },
          sourcePosition: Position.Right,
          targetPosition: Position.Left,
          data: {
            label: (
              <div className="flex items-start gap-2.5 text-left">
                <div
                  className={`p-1.5 shrink-0 border-2 ${
                    isTarget
                      ? "border-[#2563eb] bg-[#2563eb] text-white"
                      : isSource
                      ? "border-[#161a26] bg-[#161a26] text-white"
                      : "border-[#161a26] bg-[#f4f5f7] text-[#161a26]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[#161a26] truncate">
                    {hop.title}
                  </div>
                  <div className="text-[11px] text-[#5e6472] truncate">{hop.role}</div>
                </div>
              </div>
            ),
          },
          style: {
            width: 180,
            padding: "9px 10px",
            borderRadius: "0px",
            border: isTarget
              ? "2px solid #2563eb"
              : "2px solid #161a26",
            background: isTarget ? "#eef2ff" : "#ffffff",
            cursor: "pointer",
          },
        };
      }),
    [currentEdge]
  );

  const edges: Edge[] = useMemo(
    () =>
      SEQUENCE.map((seq, idx) => {
        const isCurrent = idx === activeHopIndex;
        const isPassed = idx < activeHopIndex;
        const stroke = isCurrent ? "#2563eb" : isPassed ? "#161a26" : "#9aa1af";

        return {
          id: `flow-${seq.from}-${seq.to}`,
          source: seq.from,
          target: seq.to,
          animated: isCurrent,
          label: isCurrent ? seq.label : undefined,
          labelStyle: { fontSize: 10, fontWeight: 800, fill: "#2563eb" },
          labelBgStyle: { fill: "#ffffff", fillOpacity: 0.95 },
          style: {
            stroke,
            strokeWidth: isCurrent ? 2.5 : 1.5,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: stroke,
          },
        };
      }),
    [activeHopIndex]
  );

  return (
    <section className="border-b-2 border-[var(--color-ink)] bg-[var(--color-paper-3)]">
      <div className="wf-container py-16 lg:py-20">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl space-y-3">
            <h2 className="text-3xl text-[var(--color-ink)] sm:text-4xl">
              One request. Five stops. One destination.
            </h2>
            <p className="text-sm leading-relaxed text-[var(--color-ink-2)]">
              Click any station on the board to inspect what the resolver sends and receives at
              that hop.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="wf-btn-secondary"
            >
              {playing ? (
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{playing ? "Pause packet" : "Play packet"}</span>
            </button>
            <ProtectedLink to="/visualizer" className="wf-btn-primary">
              <span>Full visualizer</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </ProtectedLink>
          </div>
        </div>

        {/* Wayfind Topology + Station Plate */}
        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 border-2 border-[var(--color-ink)] bg-[var(--color-paper)]">
            <div className="h-[340px] w-full">
              <ReactFlow
                nodes={nodes}
                edges={edges}
                fitView
                panOnDrag={false}
                zoomOnScroll={false}
                nodesDraggable={false}
                onNodeClick={(_, node) => {
                  const foundIdx = SEQUENCE.findIndex((s) => s.to === node.id);
                  if (foundIdx !== -1) {
                    setPlaying(false);
                    setActiveHopIndex(foundIdx);
                  }
                }}
                proOptions={{ hideAttribution: true }}
              >
                <Background gap={20} color="#cbd5e1" />
              </ReactFlow>
            </div>
          </div>

          <div className="lg:col-span-4 wf-plate p-6 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b-2 border-[var(--color-ink-rule)] pb-3">
                <span className="text-xs font-medium text-[var(--color-rule)]">Station</span>
                <span className="wf-figure-amber text-xl">
                  0{activeHopIndex + 1} / 0{SEQUENCE.length}
                </span>
              </div>

              <div>
                <h3 className="text-xl text-[var(--color-paper)]">{selectedHop.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--color-rule)]">
                  {selectedHop.explanation}
                </p>
              </div>

              <div className="border-2 border-[var(--color-ink-rule)] bg-[var(--color-ink-2)] p-3 text-xs text-[var(--color-accent-2)]">
                {selectedHop.packet}
              </div>
            </div>

            {/* Square Cell Step Picker */}
            <div className="mt-6 grid grid-cols-5 gap-0 border-2 border-[var(--color-ink-rule)]">
              {SEQUENCE.map((seq, idx) => (
                <button
                  key={seq.to}
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setActiveHopIndex(idx);
                  }}
                  aria-label={`Select hop ${idx + 1}`}
                  className={`py-2 text-xs font-extrabold transition-colors duration-100 ${
                    idx < 4 ? "border-r-2 border-[var(--color-ink-rule)]" : ""
                  } ${
                    idx === activeHopIndex
                      ? "bg-[var(--color-accent)] text-[var(--color-accent-ink)]"
                      : "text-[var(--color-paper)] hover:bg-[var(--color-ink-2)]"
                  }`}
                >
                  0{idx + 1}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
