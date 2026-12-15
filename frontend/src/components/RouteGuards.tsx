import React from "react";
import { Link, type LinkProps, Navigate, Outlet, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { DomainFlowLogo } from "./Logo";

const AuthLoadingScreen: React.FC = () => (
  <div className="wf-page min-h-screen flex flex-col items-center justify-center gap-4">
    <DomainFlowLogo size={36} />
    <div className="wf-card px-5 py-3 flex items-center gap-2.5 text-sm font-extrabold text-[var(--color-ink)]">
      <Loader2 className="h-4 w-4 animate-spin text-[var(--color-accent)]" aria-hidden="true" />
      <span>Verifying session...</span>
    </div>
  </div>
);

export const ProtectedRoute: React.FC = () => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <AuthLoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
};

export const PublicOnlyRoute: React.FC = () => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <AuthLoadingScreen />;
  }

  if (user) {
    const state = location.state as { from?: { pathname?: string; search?: string } } | null;
    const rawPath = state?.from?.pathname;
    const target =
      rawPath && rawPath !== "/login" && rawPath !== "/signup"
        ? `${rawPath}${state?.from?.search || ""}`
        : "/dashboard";
    return <Navigate to={target} replace />;
  }

  return <Outlet />;
};

/**
 * Navigation link to a protected route that routes unauthenticated visitors
 * straight to /login while preserving the intended destination in location.state.from.
 */
export const ProtectedLink: React.FC<LinkProps> = ({ to, state, ...rest }) => {
  const { user, loading } = useAuth();
  const targetPath = typeof to === "string" ? to : to.pathname || "/dashboard";

  if (!loading && user) {
    return <Link to={to} state={state} {...rest} />;
  }

  return (
    <Link
      to="/login"
      state={{ from: { pathname: targetPath } }}
      {...rest}
    />
  );
};
