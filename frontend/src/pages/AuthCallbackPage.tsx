import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, Loader2 } from "lucide-react";
import { DomainFlowLogo } from "../components/Logo";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";

export const OAUTH_REDIRECT_KEY = "domainflow_oauth_redirect";

function getSafeRedirectPath(): string {
  const raw = sessionStorage.getItem(OAUTH_REDIRECT_KEY) || "/dashboard";
  sessionStorage.removeItem(OAUTH_REDIRECT_KEY);
  if (
    raw.startsWith("/") &&
    !raw.startsWith("//") &&
    raw !== "/login" &&
    raw !== "/signup" &&
    raw !== "/auth/callback"
  ) {
    return raw;
  }
  return "/dashboard";
}

export const AuthCallbackPage: React.FC = () => {
  const navigate = useNavigate();
  const { completeOAuthLogin } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const processedRef = useRef(false);

  useEffect(() => {
    if (processedRef.current) return;

    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const oauthError =
      searchParams.get("error_description") ||
      searchParams.get("error") ||
      hashParams.get("error_description") ||
      hashParams.get("error");

    if (oauthError) {
      processedRef.current = true;
      setError(`Google sign-in was cancelled or failed: ${oauthError}`);
      return;
    }

    if (!supabase) {
      processedRef.current = true;
      setError(
        "Supabase authentication is not configured (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY)."
      );
      return;
    }

    let active = true;

    const finalizeSession = async (accessToken: string) => {
      if (processedRef.current) return;
      processedRef.current = true;
      try {
        await completeOAuthLogin(accessToken);
        if (!active) return;
        navigate(getSafeRedirectPath(), { replace: true });
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Failed to establish DomainFlow session from Google sign-in."
        );
      }
    };

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session?.access_token) {
        void finalizeSession(session.access_token);
      }
    });

    supabase.auth
      .getSession()
      .then(({ data, error: sessionError }) => {
        if (!active) return;
        if (sessionError) {
          processedRef.current = true;
          setError(sessionError.message);
          return;
        }
        if (data.session?.access_token) {
          void finalizeSession(data.session.access_token);
        }
      })
      .catch(() => {
        if (!active || processedRef.current) return;
        processedRef.current = true;
        setError("Unable to retrieve Google authentication session.");
      });

    const timeout = setTimeout(() => {
      if (!active || processedRef.current) return;
      processedRef.current = true;
      setError("Google authentication timed out or no active session was returned.");
    }, 10000);

    return () => {
      active = false;
      clearTimeout(timeout);
      authListener.subscription.unsubscribe();
    };
  }, [completeOAuthLogin, navigate]);

  return (
    <div className="wf-page flex flex-col justify-center px-4 py-12 sm:px-6">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex items-center gap-2.5">
          <DomainFlowLogo size={34} />
          <span className="text-lg font-extrabold tracking-tight text-[var(--color-ink)]">
            DomainFlow
          </span>
        </div>

        {error ? (
          <div className="wf-card p-6 space-y-4">
            <div className="flex items-start gap-2.5 border-2 border-[var(--color-ink)] bg-rose-100 p-3.5 text-xs font-extrabold text-[var(--color-ink)]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link to="/login" className="wf-btn-primary flex-1">
                Back to log in
              </Link>
              <Link to="/signup" className="wf-btn-secondary flex-1">
                Back to sign up
              </Link>
            </div>
          </div>
        ) : (
          <div className="wf-card p-6 flex items-center gap-3 text-sm font-extrabold text-[var(--color-ink)]">
            <Loader2
              className="h-5 w-5 animate-spin text-[var(--color-accent)] shrink-0"
              aria-hidden="true"
            />
            <span>Completing Google sign-in...</span>
          </div>
        )}
      </div>
    </div>
  );
};
