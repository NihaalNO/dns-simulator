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
      setSavedMsg("Settings saved and applied to backend.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Configure default DNS resolver, caching behavior, simulation speed, and inspect backend connectivity.
        </p>
      </div>

      {/* Connection Status Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Server className="h-4 w-4 text-blue-600" />
            Backend & Persistence Status
          </div>
          <Badge variant={health ? "green" : "red"}>
            {health ? "API ONLINE" : "API OFFLINE"}
          </Badge>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
            <div className="text-slate-500">PostgreSQL Persistence</div>
            <div className="mt-1 font-medium text-slate-900 flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5 text-blue-600" />
              {health?.database_connected
                ? "Connected (Supabase / PostgreSQL)"
                : "Local Demonstration Mode (In-Memory)"}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
            <div className="text-slate-500">Frontend Supabase Client</div>
            <div className="mt-1 font-medium text-slate-900">
              {isSupabaseConfigured ? "Configured (Anon Key)" : "Not Configured (Optional)"}
            </div>
          </div>
        </div>
      </div>

      {/* Settings Form */}
      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-5"
      >
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Default Public DNS Resolver IP
            </label>
            <input
              type="text"
              value={settings.dns_resolver}
              onChange={(e) => setSettings({ ...settings, dns_resolver: e.target.value })}
              placeholder="8.8.8.8"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-blue-500 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Only public unicast resolver IPs are permitted (e.g., 8.8.8.8, 1.1.1.1, 9.9.9.9).
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Default Record Type
            </label>
            <select
              value={settings.default_record_type}
              onChange={(e) =>
                setSettings({ ...settings, default_record_type: e.target.value as RecordType })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {["A", "AAAA", "CNAME", "MX", "NS", "TXT", "SOA", "PTR"].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Cache TTL Override (seconds)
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
              placeholder="Leave blank to use upstream TTL"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Visualizer Step Speed (ms)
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
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.cache_enabled}
            onChange={(e) => setSettings({ ...settings, cache_enabled: e.target.checked })}
            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          Enable Backend DNS Response Caching
        </label>

        {savedMsg && (
          <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {savedMsg}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
            {errorMsg}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </form>
    </div>
  );
};
