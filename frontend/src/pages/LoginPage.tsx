import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { DomainFlowLogo } from "../components/Logo";
import { GoogleAuthButton } from "../components/GoogleAuthButton";
import { useAuth } from "../context/AuthContext";

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const state = location.state as { from?: { pathname?: string; search?: string } } | null;
  const rawPath = state?.from?.pathname;
  const redirectTarget =
    rawPath && rawPath !== "/login" && rawPath !== "/signup"
      ? `${rawPath}${state?.from?.search || ""}`
      : "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { email?: string; password?: string } = {};
    if (!email.trim() || !email.includes("@")) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (!password) {
      nextErrors.password = "Enter your password.";
    }
    setFieldErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Invalid email or password.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="wf-page flex flex-col justify-center px-4 py-12 sm:px-6">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="space-y-3">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <DomainFlowLogo size={34} />
            <span className="text-lg font-extrabold tracking-tight text-[var(--color-ink)]">
              DomainFlow
            </span>
          </Link>
          <h1 className="text-3xl text-[var(--color-ink)]">Log in to your workspace.</h1>
          <p className="text-sm text-[var(--color-ink-2)]">
            {rawPath && rawPath !== "/login" && rawPath !== "/signup"
              ? `Sign in to continue to ${rawPath}.`
              : "Access live DNS lookups, protocol simulations, and analytics."}
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="wf-card p-6 space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-extrabold text-[var(--color-ink)] mb-1.5"
            >
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="wf-input"
            />
            {fieldErrors.email && (
              <p className="mt-1.5 text-xs font-medium text-rose-700">{fieldErrors.email}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-extrabold text-[var(--color-ink)] mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="wf-input pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-2 p-1 text-[var(--color-muted)] hover:text-[var(--color-ink)]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="mt-1.5 text-xs font-medium text-rose-700">{fieldErrors.password}</p>
            )}
          </div>

          {formError && (
            <div className="border-2 border-[var(--color-ink)] bg-rose-100 px-3 py-2 text-xs font-extrabold text-[var(--color-ink)]">
              {formError}
            </div>
          )}

          <button type="submit" disabled={submitting} className="wf-btn-primary w-full">
            <span>{submitting ? "Logging in..." : "Log in"}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[var(--color-rule)]" />
            <span className="mx-3 shrink-0 text-xs text-[var(--color-muted)]">or</span>
            <div className="flex-grow border-t border-[var(--color-rule)]" />
          </div>

          <GoogleAuthButton
            redirectTo={redirectTarget}
            disabled={submitting}
            onError={(msg) => setFormError(msg)}
          />
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-ink-2)]">
          <span>
            No account yet?{" "}
            <Link
              to="/signup"
              state={location.state}
              className="font-extrabold text-[var(--color-ink)] underline underline-offset-4 hover:text-[var(--color-accent)]"
            >
              Create an account
            </Link>
          </span>
          <Link
            to="/"
            className="text-[var(--color-muted)] underline underline-offset-4 hover:text-[var(--color-ink)]"
          >
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
};
