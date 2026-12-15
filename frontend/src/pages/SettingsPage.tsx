import React, { useEffect, useState } from "react";
import { CheckCircle2, Database, Save, Server } from "lucide-react";
import { api } from "../lib/api";
import { isSupabaseConfigured } from "../lib/supabase";
import { Badge } from "../components/Badge";
import type { AppSettings, HealthResponse, RecordType } from "../types/dns";

export const SettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>({
    dns_resolver: "8.8.8.8",
    default_record_type: "A",
    cache_enabled: true,
    cache_ttl_override: null,
    simulation_speed_ms: 900,
  });
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.getSettings(), api.health()])
      .then(([s, h]) => {
        setSettings(s);
        setHealth(h);
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setErrorMsg(null);
    try {
      const updated = await api.updateSettings(settings);
      setSettings(updated);
      setSavedMsg("Settings saved and applied to your workspace.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="border-b-2 border-[var(--color-ink)] pb-5">
        <h1 className="text-3xl text-[var(--color-ink)]">Settings</h1>
        <p className="mt-1.5 text-sm text-[var(--color-ink-2)]">
          Configure your default DNS resolver, caching behavior, simulation speed, and inspect
          backend connectivity.
        </p>
      </div>

      {/* Connection Status Plate */}
      <div className="wf-plate p-5 space-y-4">
        <div className="flex items-center justify-between border-b-2 border-[var(--color-ink-rule)] pb-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--color-paper)]">
            <Server className="h-4 w-4 text-[var(--color-accent-2)]" aria-hidden="true" />
            <span>Backend and persistence status</span>
          </div>
          <Badge variant={health ? "green" : "red"}>
            {health ? "API online" : "API offline"}
          </Badge>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
          <div className="border-2 border-[var(--color-ink-rule)] bg-[var(--color-ink-2)] p-3">
            <div className="text-[var(--color-rule)]">PostgreSQL persistence</div>
            <div className="mt-1 font-extrabold text-[var(--color-accent-2)] flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {health?.database_connected
                  ? "Connected (Supabase / PostgreSQL)"
                  : "In-Memory Persistence"}
              </span>
            </div>
          </div>
          <div className="border-2 border-[var(--color-ink-rule)] bg-[var(--color-ink-2)] p-3">
            <div className="text-[var(--color-rule)]">Frontend Supabase client</div>
            <div className="mt-1 font-extrabold text-[var(--color-paper)]">
              {isSupabaseConfigured ? "Configured (Anon key)" : "Not configured (optional)"}
            </div>
          </div>
        </div>
      </div>

      {/* Settings Form */}
      <form onSubmit={handleSave} className="wf-card p-6 space-y-5">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-extrabold text-[var(--color-ink)] mb-1.5">
              Default public DNS resolver IP
            </label>
            <input
              type="text"
              value={settings.dns_resolver}
              onChange={(e) => setSettings({ ...settings, dns_resolver: e.target.value })}
              placeholder="8.8.8.8"
              className="wf-input"
            />
            <p className="mt-1.5 text-[11px] text-[var(--color-muted)]">
              Only public unicast resolver IPs are permitted (8.8.8.8, 1.1.1.1, 9.9.9.9).
            </p>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-[var(--color-ink)] mb-1.5">
              Default record type
            </label>
            <select
              value={settings.default_record_type}
              onChange={(e) =>
                setSettings({ ...settings, default_record_type: e.target.value as RecordType })
              }
              className="wf-input font-extrabold"
            >
              {["A", "AAAA", "CNAME", "MX", "NS", "TXT", "SOA", "PTR"].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-[var(--color-ink)] mb-1.5">
              Cache TTL override (seconds)
            </label>
            <input
              type="number"
              min={1}
              max={86400}
              value={settings.cache_ttl_override ?? ""}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  cache_ttl_override: e.target.value ? Number(e.target.value) : null,
                })
              }
              placeholder="Upstream TTL (default)"
              className="wf-input"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold text-[var(--color-ink)] mb-1.5">
              Visualizer step speed (ms)
            </label>
            <input
              type="number"
              min={200}
              max={3000}
              step={50}
              value={settings.simulation_speed_ms}
              onChange={(e) =>
                setSettings({ ...settings, simulation_speed_ms: Number(e.target.value) })
              }
              className="wf-input"
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm font-medium text-[var(--color-ink)] cursor-pointer">
          <input
            type="checkbox"
            checked={settings.cache_enabled}
            onChange={(e) => setSettings({ ...settings, cache_enabled: e.target.checked })}
            className="h-4 w-4 border-2 border-[var(--color-ink)] accent-[var(--color-accent)]"
          />
          <span>Enable backend DNS response caching</span>
        </label>

        {savedMsg && (
          <div className="flex items-center gap-2 border-2 border-[var(--color-ink)] bg-emerald-100 px-3 py-2 text-xs font-extrabold text-[var(--color-ink)]">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>{savedMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="border-2 border-[var(--color-ink)] bg-rose-100 px-3 py-2 text-xs font-extrabold text-[var(--color-ink)]">
            {errorMsg}
          </div>
        )}

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="wf-btn-primary">
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{saving ? "Saving..." : "Save settings"}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
