import React, { useEffect, useMemo, useState } from "react";
import {
  Background,
  Controls,
  Edge,
  MarkerType,
  Node,
  Position,
  ReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Info,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { api } from "../lib/api";
import { Badge, statusToVariant } from "../components/Badge";
import type { RecordType, ResolutionMode, SimulateResponse } from "../types/dns";

const TOPOLOGY_NODES: {
  id: string;
  label: string;
  sublabel: string;
  x: number;
  y: number;
}[] = [
  { id: "client", label: "1. Client / Browser", sublabel: "Stub resolver", x: 30, y: 150 },
  {
    id: "resolver",
    label: "2. Recursive DNS Resolver",
    sublabel: "8.8.8.8 / ISP resolver",
    x: 280,
    y: 150,
  },
  { id: "root", label: "3. Root DNS Server", sublabel: "a.root-servers.net (.)", x: 560, y: 20 },
  { id: "tld", label: "4. TLD DNS Server", sublabel: ".com / .org / .io", x: 560, y: 150 },
  {
    id: "authoritative",
    label: "5. Authoritative DNS Server",
    sublabel: "Zone holder (AA=1)",
    x: 560,
    y: 280,
  },
  {
    id: "final_ip",
    label: "6. Final IP Address",
    sublabel: "Ready for TCP/TLS",
    x: 30,
    y: 310,
  },
];

export const VisualizerPage: React.FC = () => {
  const [domain, setDomain] = useState("youtube.com");
  const [recordType, setRecordType] = useState<RecordType>("A");
  const [mode, setMode] = useState<ResolutionMode>("recursive");
  const [speedMs, setSpeedMs] = useState(950);
  const [simulation, setSimulation] = useState<SimulateResponse | null>(null);
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSimulation = async (autoPlay = true) => {
    setLoading(true);
    setError(null);
    setIsPlaying(false);
    try {
      const res = await api.simulate(domain, recordType, mode);
      setSimulation(res);
      setStepIndex(0);
      setIsPlaying(autoPlay);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulation failed");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runSimulation(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isPlaying || !simulation) return;
    if (stepIndex >= simulation.steps.length - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = setTimeout(() => {
      setStepIndex((prev) => Math.min(prev + 1, simulation.steps.length - 1));
    }, speedMs);
    return () => clearTimeout(timer);
  }, [isPlaying, stepIndex, simulation, speedMs]);

  const currentStep = simulation?.steps[stepIndex] ?? null;

  const nodes: Node[] = useMemo(() => {
    return TOPOLOGY_NODES.map((n) => {
      const isSource = currentStep?.source_node === n.id;
      const isTarget = currentStep?.target_node === n.id;
      const isActive = isSource || isTarget;

      const borderColor = isTarget ? "#2563eb" : "#161a26";
      const bgColor = isTarget ? "#eef2ff" : isSource ? "#f4f5f7" : "#ffffff";

      return {
        id: n.id,
        position: { x: n.x, y: n.y },
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        data: {
          label: (
            <div className="text-left">
              <div className="text-xs font-extrabold text-[#161a26]">{n.label}</div>
              <div className="text-[11px] text-[#5e6472] mt-0.5">{n.sublabel}</div>
              {isActive && (
                <div
                  className={`mt-1.5 inline-block px-1.5 py-0.5 text-[10px] font-extrabold ${
                    isSource
                      ? "bg-[#161a26] text-[#f4f5f7]"
                      : "bg-[#2563eb] text-white"
                  }`}
                >
                  {isSource ? "Sending" : "Receiving"}
                </div>
              )}
            </div>
          ),
        },
        style: {
          width: 200,
          padding: "10px 12px",
          borderRadius: "0px",
          border: `2px solid ${borderColor}`,
          background: bgColor,
        },
      };
    });
  }, [currentStep]);

  const edges: Edge[] = useMemo(() => {
    if (!simulation) return [];

    return simulation.steps.slice(0, stepIndex + 1).map((step, idx) => {
      const isCurrent = idx === stepIndex;
      const stroke = isCurrent
        ? "#2563eb"
        : step.status === "referral"
        ? "#d97706"
        : "#161a26";

      return {
        id: `e-${step.step_number}`,
        source: step.source_node,
        target: step.target_node,
        animated: isCurrent,
        label: `#${step.step_number} ${step.message_type}`,
        labelStyle: {
          fontSize: 10,
          fontWeight: isCurrent ? 800 : 500,
          fill: isCurrent ? "#2563eb" : "#161a26",
        },
        labelBgStyle: {
          fill: "#ffffff",
          fillOpacity: 0.95,
        },
        style: {
          stroke,
          strokeWidth: isCurrent ? 2.5 : 1.5,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: stroke,
        },
      };
    });
  }, [simulation, stepIndex]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b-2 border-[var(--color-ink)] pb-5">
        <div>
          <h1 className="text-3xl text-[var(--color-ink)]">DNS resolution visualizer</h1>
          <p className="mt-1.5 text-sm text-[var(--color-ink-2)]">
            Step through how DNS queries travel between Browser, Recursive Resolver, Root, TLD, and
            Authoritative servers.
          </p>
        </div>
        <Badge variant="purple">Educational simulation</Badge>
      </div>

      {/* Controls Bar */}
      <div className="wf-card p-5 space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-4">
            <label className="block text-xs font-extrabold text-[var(--color-ink)] mb-1.5">
              Domain name
            </label>
            <input
              type="text"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="youtube.com"
              className="wf-input"
            />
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
              {["A", "AAAA", "CNAME", "MX", "NS", "TXT", "SOA"].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-extrabold text-[var(--color-ink)] mb-1.5">
              Resolution mode
            </label>
            <div className="grid grid-cols-2 gap-0 border-2 border-[var(--color-ink)]">
              {(["recursive", "iterative"] as ResolutionMode[]).map((m, idx) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`py-2 text-xs font-extrabold capitalize transition-colors duration-100 ${
                    idx === 0 ? "border-r-2 border-[var(--color-ink)]" : ""
                  } ${
                    mode === m
                      ? "bg-[var(--color-ink)] text-[var(--color-paper)]"
                      : "bg-[var(--color-paper-3)] text-[var(--color-ink)] hover:bg-[var(--color-paper)]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-2 flex items-end">
            <button
              type="button"
              onClick={() => runSimulation(true)}
              disabled={loading}
              className="wf-btn-primary w-full"
            >
              <GitBranch className="h-4 w-4" aria-hidden="true" />
              <span>{loading ? "Loading..." : "Simulate"}</span>
            </button>
          </div>
        </div>

        {/* Playback Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-[var(--color-ink)] pt-3">
          <div className="flex flex-wrap items-center gap-2">
            {!isPlaying ? (
              <button
                type="button"
                onClick={() => {
                  if (simulation && stepIndex >= simulation.steps.length - 1) {
                    setStepIndex(0);
                  }
                  setIsPlaying(true);
                }}
                disabled={!simulation}
                className="wf-btn-primary py-2 px-3 text-xs"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {simulation && stepIndex > 0 && stepIndex < simulation.steps.length - 1
                    ? "Resume"
                    : "Play"}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsPlaying(false)}
                className="inline-flex items-center gap-1.5 border-2 border-[var(--color-ink)] bg-[var(--color-accent-2)] px-3 py-2 text-xs font-extrabold text-[var(--color-ink)]"
              >
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pause</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setStepIndex((p) => Math.max(0, p - 1));
              }}
              disabled={!simulation || stepIndex === 0}
              className="wf-btn-secondary py-2 px-3 text-xs"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Previous</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setStepIndex((p) =>
                  simulation ? Math.min(simulation.steps.length - 1, p + 1) : 0
                );
              }}
              disabled={!simulation || stepIndex >= simulation.steps.length - 1}
              className="wf-btn-secondary py-2 px-3 text-xs"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setStepIndex(0);
              }}
              disabled={!simulation}
              className="wf-btn-secondary py-2 px-3 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs text-[var(--color-ink-2)]">
            <span>
              Step{" "}
              <strong className="text-[var(--color-ink)]">
                {simulation ? stepIndex + 1 : 0} / {simulation?.steps.length ?? 0}
              </strong>
            </span>
            <label className="flex items-center gap-1.5">
              <span>Speed:</span>
              <select
                value={speedMs}
                onChange={(e) => setSpeedMs(Number(e.target.value))}
                className="border-2 border-[var(--color-ink)] bg-[var(--color-paper-3)] px-2 py-1 text-xs font-extrabold"
              >
                <option value={1400}>Slow</option>
                <option value={950}>Normal</option>
                <option value={450}>Fast</option>
              </select>
            </label>
          </div>
        </div>
      </div>

      {error && (
        <div className="border-2 border-[var(--color-ink)] bg-rose-100 p-4 text-sm font-extrabold text-[var(--color-ink)]">
          {error}
        </div>
      )}

      {/* Topology + Step Inspector */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 wf-card overflow-hidden">
          <div className="h-[430px] w-full bg-[var(--color-paper)]">
            <ReactFlow nodes={nodes} edges={edges} fitView proOptions={{ hideAttribution: true }}>
              <Background gap={18} color="#cbd5e1" />
              <Controls showInteractive={false} />
            </ReactFlow>
          </div>
          {simulation && (
            <div className="flex items-center gap-2 border-t-2 border-[var(--color-ink)] bg-[var(--color-paper-2)] px-4 py-2.5 text-xs text-[var(--color-ink-2)]">
              <Info className="h-4 w-4 text-[var(--color-accent)] shrink-0" aria-hidden="true" />
              <span>{simulation.disclaimer}</span>
            </div>
          )}
        </div>

        {/* Step Details Plate */}
        <div className="wf-plate p-5 flex flex-col justify-between">
          {currentStep ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b-2 border-[var(--color-ink-rule)] pb-3">
                <span className="wf-figure-amber text-base">
                  Step 0{currentStep.step_number}
                </span>
                <Badge variant={statusToVariant(currentStep.status)}>{currentStep.status}</Badge>
              </div>

              <div className="space-y-2 text-xs border-b-2 border-[var(--color-ink-rule)] pb-3">
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--color-rule)]">Sender</span>
                  <span className="font-extrabold text-[var(--color-paper)] text-right">
                    {currentStep.source_label}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--color-rule)]">Receiver</span>
                  <span className="font-extrabold text-[var(--color-paper)] text-right">
                    {currentStep.target_label}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--color-rule)]">Message</span>
                  <span className="font-extrabold text-[var(--color-accent-2)] text-right">
                    {currentStep.message_type}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--color-rule)]">Flags</span>
                  <span className="text-[var(--color-paper)] text-right">
                    {currentStep.dns_flags}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--color-rule)]">Sim latency</span>
                  <span className="wf-figure-amber">
                    {currentStep.simulated_latency_ms} ms
                  </span>
                </div>
              </div>

              <div>
                <div className="text-xs text-[var(--color-rule)] mb-1">Packet payload</div>
                <div className="border-2 border-[var(--color-ink-rule)] bg-[var(--color-ink-2)] p-3 text-xs text-[var(--color-accent-2)]">
                  {currentStep.query_or_response}
                </div>
              </div>

              <div>
                <div className="text-xs text-[var(--color-rule)] mb-1">Server action</div>
                <p className="text-xs font-extrabold text-[var(--color-paper)]">
                  {currentStep.server_response}
                </p>
              </div>

              <div className="border-2 border-[var(--color-accent)] bg-[var(--color-ink-2)] p-3 text-xs text-[var(--color-paper)] leading-relaxed">
                {currentStep.explanation}
              </div>
            </div>
          ) : (
            <div className="text-sm text-[var(--color-rule)]">
              Run a simulation to inspect protocol steps.
            </div>
          )}

          {simulation && (
            <div className="mt-4 border-t-2 border-[var(--color-ink-rule)] pt-3 flex items-center justify-between text-xs text-[var(--color-rule)]">
              <span>Mode: {simulation.mode}</span>
              <span className="wf-figure-amber">
                Total {simulation.total_simulated_latency_ms} ms
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
