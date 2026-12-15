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
  { id: "client", label: "1. Client / Browser", sublabel: "Stub Resolver", x: 30, y: 150 },
  {
    id: "resolver",
    label: "2. Recursive DNS Resolver",
    sublabel: "8.8.8.8 / ISP Resolver",
    x: 280,
    y: 150,
  },
  { id: "root", label: "3. Root DNS Server", sublabel: "a.root-servers.net (.)", x: 560, y: 20 },
  { id: "tld", label: "4. TLD DNS Server", sublabel: ".com / .org / .io", x: 560, y: 150 },
  {
    id: "authoritative",
    label: "5. Authoritative DNS Server",
    sublabel: "Zone Holder (AA=1)",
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

      let borderColor = "#cbd5e1";
      let bgColor = "#ffffff";
      let shadow = "0 1px 2px rgba(15, 23, 42, 0.06)";

      if (isTarget) {
        borderColor = "#2563eb";
        bgColor = "#eff6ff";
        shadow = "0 0 0 3px rgba(37, 99, 235, 0.2)";
      } else if (isSource) {
        borderColor = "#3b82f6";
        bgColor = "#f8fafc";
      }

      return {
        id: n.id,
        position: { x: n.x, y: n.y },
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        data: {
          label: (
            <div className="text-left">
              <div className="text-xs font-semibold text-slate-900">{n.label}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">{n.sublabel}</div>
              {isActive && (
                <div className="mt-1 inline-block rounded bg-blue-600 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                  {isSource ? "SENDING" : "RECEIVING"}
                </div>
              )}
            </div>
          ),
        },
        style: {
          width: 195,
          padding: "10px 12px",
          borderRadius: "12px",
          border: `2px solid ${borderColor}`,
          background: bgColor,
          boxShadow: shadow,
          transition: "all 0.25s ease",
        },
      };
    });
  }, [currentStep]);

  const edges: Edge[] = useMemo(() => {
    if (!simulation) return [];
    const seenPairs = new Map<string, number>();

    return simulation.steps.slice(0, stepIndex + 1).map((step, idx) => {
      const pairKey = `${step.source_node}->${step.target_node}`;
      const count = (seenPairs.get(pairKey) || 0) + 1;
      seenPairs.set(pairKey, count);

      const isCurrent = idx === stepIndex;
      const stroke = isCurrent
        ? "#2563eb"
        : step.status === "referral"
        ? "#d97706"
        : "#10b981";

      return {
        id: `e-${step.step_number}`,
        source: step.source_node,
        target: step.target_node,
        animated: isCurrent,
        label: `#${step.step_number} ${step.message_type}`,
        labelStyle: {
          fontSize: 10,
          fontWeight: isCurrent ? 700 : 500,
          fill: isCurrent ? "#1d4ed8" : "#475569",
        },
        labelBgStyle: {
          fill: "#ffffff",
          fillOpacity: 0.9,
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              DNS Resolution Visualizer
            </h1>
            <Badge variant="purple">Educational Protocol Simulation</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Step through how DNS queries travel between Browser, Recursive Resolver, Root, TLD, and Authoritative servers.
          </p>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-600 mb-1">Domain Name</label>
            <input
              type="text"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="youtube.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Record Type</label>
            <select
              value={recordType}
              onChange={(e) => setRecordType(e.target.value as RecordType)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              {["A", "AAAA", "CNAME", "MX", "NS", "TXT", "SOA"].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-600 mb-1">Resolution Mode</label>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
              {(["recursive", "iterative"] as ResolutionMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`rounded-md py-1.5 text-xs font-medium capitalize transition-colors ${
                    mode === m
                      ? "bg-white text-blue-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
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
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <GitBranch className="h-4 w-4" />
              {loading ? "Loading..." : "Simulate"}
            </button>
          </div>
        </div>

        {/* Playback Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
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
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                {simulation && stepIndex > 0 && stepIndex < simulation.steps.length - 1
                  ? "Resume"
                  : "Play"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsPlaying(false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
              >
                <Pause className="h-3.5 w-3.5" />
                Pause
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setStepIndex((p) => Math.max(0, p - 1));
              }}
              disabled={!simulation || stepIndex === 0}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Previous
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
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setStepIndex(0);
              }}
              disabled={!simulation}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span>
              Step{" "}
              <strong className="text-slate-900">
                {simulation ? stepIndex + 1 : 0} / {simulation?.steps.length ?? 0}
              </strong>
            </span>
            <label className="flex items-center gap-1.5">
              Speed:
              <select
                value={speedMs}
                onChange={(e) => setSpeedMs(Number(e.target.value))}
                className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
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
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Topology + Step Inspector */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="h-[430px] w-full">
            <ReactFlow nodes={nodes} edges={edges} fitView proOptions={{ hideAttribution: true }}>
              <Background gap={18} color="#e2e8f0" />
              <Controls showInteractive={false} />
            </ReactFlow>
          </div>
          {simulation && (
            <div className="flex items-center gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
              <Info className="h-4 w-4 text-blue-600 shrink-0" />
              <span>{simulation.disclaimer}</span>
            </div>
          )}
        </div>

        {/* Step Details Panel */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between">
          {currentStep ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Step {currentStep.step_number} Details
                </span>
                <Badge variant={statusToVariant(currentStep.status)}>
                  {currentStep.status.toUpperCase()}
                </Badge>
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Sender:</span>
                  <span className="font-medium text-slate-900">{currentStep.source_label}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Receiver:</span>
                  <span className="font-medium text-slate-900">{currentStep.target_label}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Message Type:</span>
                  <span className="font-medium text-blue-700">{currentStep.message_type}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Flags:</span>
                  <span className="font-mono text-slate-700">{currentStep.dns_flags}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Simulated Latency:</span>
                  <span className="font-mono text-slate-900">
                    {currentStep.simulated_latency_ms} ms
                  </span>
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-500 mb-1">Payload / Packet</div>
                <div className="rounded-lg bg-slate-900 p-3 font-mono text-xs text-slate-100">
                  {currentStep.query_or_response}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-500 mb-1">Server Action</div>
                <p className="text-xs font-medium text-slate-800">{currentStep.server_response}</p>
              </div>

              <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-blue-900 leading-relaxed">
                {currentStep.explanation}
              </div>
            </div>
          ) : (
            <div className="text-sm text-slate-500">Run a simulation to inspect protocol steps.</div>
          )}

          {simulation && (
            <div className="mt-4 border-t border-slate-100 pt-3 flex items-center justify-between text-xs text-slate-500">
              <span>Mode: {simulation.mode.toUpperCase()}</span>
              <span>Total Sim Latency: {simulation.total_simulated_latency_ms} ms</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
