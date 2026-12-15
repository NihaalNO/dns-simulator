import React, { useEffect, useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Database,
  FileSearch,
  GitBranch,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  User as UserIcon,
  X,
} from "lucide-react";
import { DomainFlowLogo } from "./Logo";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { HealthResponse } from "../types/dns";

const NAV_ITEMS = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/lookup", label: "DNS Lookup", icon: Search },
  { to: "/visualizer", label: "Resolution Visualizer", icon: GitBranch },
  { to: "/cache", label: "Cache Simulator", icon: Database },
  { to: "/records", label: "Record Explorer", icon: FileSearch },
  { to: "/failures", label: "Failure Simulator", icon: AlertTriangle },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/settings", label: "Settings", icon: Settings },
];

export const Layout: React.FC = () => {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState(false);

  useEffect(() => {
    let mounted = true;
    const checkHealth = () => {
      api
        .health()
        .then((res) => {
          if (mounted) {
            setHealth(res);
            setHealthError(false);
          }
        })
        .catch(() => {
          if (mounted) {
            setHealth(null);
            setHealthError(true);
          }
        });
    };
    checkHealth();
    const timer = setInterval(checkHealth, 30000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, []);

  const SidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-[var(--color-paper-3)] border-r-2 border-[var(--color-ink)] px-3.5 py-5">
      <div>
        <Link to="/" className="flex items-center gap-3 px-2 pb-6">
          <DomainFlowLogo size={32} />
          <div className="min-w-0">
            <div className="text-base font-extrabold tracking-tight text-[var(--color-ink)]">
              DomainFlow
            </div>
            <div className="text-[11px] leading-tight text-[var(--color-muted)] truncate">
              DNS Protocol Lab
            </div>
          </div>
        </Link>

        <nav aria-label="Workspace navigation" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 border-2 px-3 py-2 text-xs font-extrabold transition-colors duration-100 ${
                    isActive
                      ? "border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-accent-ink)]"
                      : "border-transparent text-[var(--color-ink)] hover:border-[var(--color-ink)] hover:bg-[var(--color-paper)]"
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="wf-plate p-3.5 text-xs space-y-1.5">
        <div className="flex items-center justify-between font-extrabold text-[var(--color-paper)]">
          <span className="flex items-center gap-1.5">
            <Activity className="h-3.5 w-3.5 text-[var(--color-accent-2)]" aria-hidden="true" />
            <span>Backend</span>
          </span>
          <span
            className={`px-1.5 py-0.5 text-[11px] font-extrabold ${
              healthError
                ? "bg-rose-200 text-[var(--color-ink)]"
                : health
                ? "bg-[var(--color-accent-2)] text-[var(--color-ink)]"
                : "bg-[var(--color-ink-2)] text-[var(--color-paper)]"
            }`}
          >
            {healthError ? "Offline" : health ? "Online" : "Checking"}
          </span>
        </div>
        <div className="text-[var(--color-rule)]">
          {healthError
            ? "Start FastAPI on port 8000"
            : health
            ? health.database_connected
              ? "PostgreSQL persistence"
              : "In-memory persistence"
            : "Connecting..."}
        </div>
      </div>
    </div>
  );

  return (
    <div className="wf-app min-h-screen flex bg-[var(--color-paper)] text-[var(--color-ink)]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[var(--color-ink)]/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-64 max-w-full h-full z-10">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 border-2 border-[var(--color-ink)] bg-[var(--color-paper-3)] p-1 text-[var(--color-ink)]"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b-2 border-[var(--color-ink)] bg-[var(--color-paper-3)] px-4 py-3 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="border-2 border-[var(--color-ink)] bg-[var(--color-paper)] p-1.5 text-[var(--color-ink)] lg:hidden shrink-0"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <p className="text-xs text-[var(--color-muted)] font-medium truncate">
              Understand the Internet, One DNS Query at a Time.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {user && (
              <div className="flex items-center gap-2 shrink-0">
                <span className="hidden sm:inline-flex items-center gap-1.5 whitespace-nowrap border-2 border-[var(--color-ink)] bg-[var(--color-paper)] px-2.5 py-1 text-xs font-extrabold text-[var(--color-ink)]">
                  <UserIcon className="h-3.5 w-3.5 text-[var(--color-accent)] shrink-0" aria-hidden="true" />
                  <span>{user.full_name}</span>
                </span>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap border-2 border-[var(--color-ink)] bg-[var(--color-paper-3)] px-2.5 py-1 text-xs font-extrabold text-[var(--color-ink)] hover:bg-[var(--color-ink)] hover:text-[var(--color-paper)] transition-colors duration-100"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Log out</span>
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 py-6 lg:px-8 max-w-7xl w-full mx-auto">
          <Outlet context={{ health }} />
        </main>
      </div>
    </div>
  );
};
