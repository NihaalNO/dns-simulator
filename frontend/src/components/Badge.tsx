import React from "react";

type Variant = "blue" | "green" | "red" | "amber" | "slate" | "purple";

const STYLES: Record<Variant, string> = {
  blue: "bg-blue-50 text-blue-700 border-blue-200",
  green: "bg-emerald-50 text-emerald-700 border-emerald-200",
  red: "bg-rose-50 text-rose-700 border-rose-200",
  amber: "bg-amber-50 text-amber-700 border-amber-200",
  slate: "bg-slate-100 text-slate-700 border-slate-200",
  purple: "bg-violet-50 text-violet-700 border-violet-200",
};

export const Badge: React.FC<{
  children: React.ReactNode;
  variant?: Variant;
  className?: string;
}> = ({ children, variant = "slate", className = "" }) => (
  <span
    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${STYLES[variant]} ${className}`}
  >
    {children}
  </span>
);

export function statusToVariant(status: string): Variant {
  switch (status) {
    case "NOERROR":
    case "HIT":
    case "resolved":
      return "green";
    case "NXDOMAIN":
    case "SERVFAIL":
    case "TIMEOUT":
    case "INVALID_DOMAIN":
    case "failed":
      return "red";
    case "NO_RECORDS":
    case "MISS":
    case "referral":
      return "amber";
    case "real":
      return "blue";
    case "simulated":
      return "purple";
    default:
      return "slate";
  }
}
