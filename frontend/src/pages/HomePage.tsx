import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, LogOut, Menu, User as UserIcon, X } from "lucide-react";
import { DomainFlowLogo } from "../components/Logo";
import { ProtectedLink } from "../components/RouteGuards";
import { useAuth } from "../context/AuthContext";
import { HeroSection } from "../components/home/HeroSection";
import { ResolutionFlowSection } from "../components/home/ResolutionFlowSection";
import { FeatureShowcaseSection } from "../components/home/FeatureShowcaseSection";
import { CacheDemoSection } from "../components/home/CacheDemoSection";

const NAV_LINKS = [
  { to: "/visualizer", label: "Visualizer" },
  { to: "/lookup", label: "Live lookup" },
  { to: "/cache", label: "Cache lab" },
  { to: "/dashboard", label: "Dashboard" },
];

export const HomePage: React.FC = () => {
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="wf-page">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-[var(--color-accent)] focus:px-4 focus:py-2 focus:text-xs focus:font-extrabold focus:text-white"
      >
        Skip to main content
      </a>

      {/* Sticky Wayfind Navigation */}
      <header className="sticky top-0 z-50 border-b-2 border-[var(--color-ink)] bg-[var(--color-paper)]/95 backdrop-blur-sm">
        <div className="wf-container flex items-center justify-between py-3.5">
          <Link to="/" className="flex items-center gap-2.5">
            <DomainFlowLogo size={30} />
            <span className="text-base font-extrabold tracking-tight text-[var(--color-ink)]">
              DomainFlow
            </span>
          </Link>

          {/* Floating Pill Nav on Desktop */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1 rounded-full border-2 border-[var(--color-ink)] bg-[var(--color-paper-3)] px-2 py-1"
          >
            {NAV_LINKS.map((item) => (
              <ProtectedLink
                key={item.to}
                to={item.to}
                className="rounded-full px-3.5 py-1.5 text-xs font-medium text-[var(--color-ink)] transition-colors duration-100 hover:bg-[var(--color-ink)] hover:text-[var(--color-paper)]"
              >
                {item.label}
              </ProtectedLink>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            {user ? (
              <>
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-1.5 border-2 border-[var(--color-ink)] bg-[var(--color-paper-3)] px-3 py-2 text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-ink)] hover:text-[var(--color-paper)] transition-colors duration-100"
                >
                  <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{user.full_name}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="inline-flex items-center gap-1.5 border-2 border-[var(--color-ink)] bg-transparent px-3 py-2 text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-ink)] hover:text-[var(--color-paper)] transition-colors duration-100"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Log out</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3 py-2 text-xs font-extrabold text-[var(--color-ink)] underline underline-offset-4 hover:text-[var(--color-accent)]"
                >
                  Log in
                </Link>
                <Link to="/signup" className="wf-btn-primary">
                  <span>Sign up</span>
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="border-2 border-[var(--color-ink)] bg-[var(--color-paper-3)] p-2 text-[var(--color-ink)] md:hidden"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="border-t-2 border-[var(--color-ink)] bg-[var(--color-paper-3)] px-6 py-4 space-y-3 md:hidden">
            <nav className="flex flex-col space-y-1">
              {NAV_LINKS.map((item) => (
                <ProtectedLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className="border-b border-[var(--color-rule)] py-2.5 text-sm font-medium text-[var(--color-ink)]"
                >
                  {item.label}
                </ProtectedLink>
              ))}
            </nav>
            <div className="pt-2 flex flex-col gap-2">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMobileMenuOpen(false);
                  }}
                  className="wf-btn-secondary w-full"
                >
                  Log out ({user.full_name})
                </button>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="wf-btn-secondary w-full"
                  >
                    Log in
                  </Link>
                  <Link
                    to="/signup"
                    onClick={() => setMobileMenuOpen(false)}
                    className="wf-btn-primary w-full"
                  >
                    Sign up
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main id="main-content">
        <HeroSection />
        <ResolutionFlowSection />
        <FeatureShowcaseSection />
        <CacheDemoSection />

        {/* Closing Band (Wayfind Ink Plate) */}
        <section className="wf-band-ink border-b-2 border-[var(--color-ink)]">
          <div className="wf-container py-16 lg:py-20 flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
            <div className="max-w-xl space-y-3">
              <h2 className="text-3xl text-[var(--color-paper)] sm:text-4xl">
                The internet is faster when you understand it.
              </h2>
              <p className="text-sm leading-relaxed text-[var(--color-rule)]">
                Start exploring the DNS infrastructure behind every website you visit.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <ProtectedLink
                to="/dashboard"
                className="inline-flex items-center gap-2 bg-[var(--color-accent)] border-2 border-[var(--color-accent)] px-6 py-3.5 text-sm font-extrabold text-[var(--color-accent-ink)] hover:bg-[var(--color-paper)] hover:text-[var(--color-ink)] hover:border-[var(--color-paper)] transition-colors duration-100"
              >
                <span>Launch DomainFlow</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </ProtectedLink>
              {!user && (
                <Link
                  to="/signup"
                  className="inline-flex items-center gap-2 border-2 border-[var(--color-paper)] px-5 py-3.5 text-sm font-extrabold text-[var(--color-paper)] hover:bg-[var(--color-paper)] hover:text-[var(--color-ink)] transition-colors duration-100"
                >
                  <span>Create account</span>
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Colophon Footer */}
      <footer className="bg-[var(--color-paper-3)]">
        <div className="wf-container py-12">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
            <div className="md:col-span-2 space-y-3">
              <div className="flex items-center gap-2.5">
                <DomainFlowLogo size={24} />
                <span className="text-sm font-extrabold text-[var(--color-ink)]">DomainFlow</span>
              </div>
              <p className="text-xs text-[var(--color-muted)] max-w-sm leading-relaxed">
                Understand the Internet, One DNS Query at a Time. Interactive DNS resolution,
                caching, and protocol simulation.
              </p>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="font-extrabold text-[var(--color-ink)]">Product</div>
              <ul className="space-y-2 text-[var(--color-ink-2)]">
                <li>
                  <ProtectedLink to="/visualizer" className="hover:text-[var(--color-accent)] underline underline-offset-4">
                    Resolution visualizer
                  </ProtectedLink>
                </li>
                <li>
                  <ProtectedLink to="/lookup" className="hover:text-[var(--color-accent)] underline underline-offset-4">
                    Live DNS lookup
                  </ProtectedLink>
                </li>
                <li>
                  <ProtectedLink to="/cache" className="hover:text-[var(--color-accent)] underline underline-offset-4">
                    Cache laboratory
                  </ProtectedLink>
                </li>
                <li>
                  <ProtectedLink to="/analytics" className="hover:text-[var(--color-accent)] underline underline-offset-4">
                    Network analytics
                  </ProtectedLink>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="font-extrabold text-[var(--color-ink)]">Resources</div>
              <ul className="space-y-2 text-[var(--color-ink-2)]">
                <li>
                  <ProtectedLink to="/records" className="hover:text-[var(--color-accent)] underline underline-offset-4">
                    DNS record explorer
                  </ProtectedLink>
                </li>
                <li>
                  <ProtectedLink to="/failures" className="hover:text-[var(--color-accent)] underline underline-offset-4">
                    Failure simulator
                  </ProtectedLink>
                </li>
                <li>
                  <a
                    href="https://github.com/NihaalNO/dns-simulator"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[var(--color-accent)] underline underline-offset-4"
                  >
                    GitHub repository
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t-2 border-[var(--color-ink)] pt-6 text-xs text-[var(--color-muted)] sm:flex-row sm:items-center">
            <span>© {new Date().getFullYear()} DomainFlow. Built for Computer Networks education.</span>
            <div className="flex items-center gap-4">
              <Link to="/login" className="text-[var(--color-ink)] underline underline-offset-4 hover:text-[var(--color-accent)]">
                Log in
              </Link>
              <Link to="/signup" className="text-[var(--color-ink)] underline underline-offset-4 hover:text-[var(--color-accent)]">
                Sign up
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
