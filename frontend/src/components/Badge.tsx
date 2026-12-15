import React from "react";

type Variant = "blue" | "green" | "red" | "amber" | "slate" | "purple";

const STYLES: Record<Variant, string> = {
  blue: "border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-accent-ink)]",
  green: "border-[var(--color-ink)] bg-emerald-100 text-[var(--color-ink)]",
  red: "border-[var(--color-ink)] bg-rose-100 text-[var(--color-ink)]",
  amber: "border-[var(--color-ink)] bg-[var(--color-accent-2)] text-[var(--color-ink)]",
  slate: "border-[var(--color-ink)] bg-[var(--color-paper-2)] text-[var(--color-ink)]",
  purple: "border-[var(--color-ink)] bg-[var(--color-ink)] text-[var(--color-accent-2)]",
};

export const Badge: React.FC<{
  children: React.ReactNode;
  variant?: Variant;
  className?: string;
}> = ({ children, variant = "slate", className = "" }) => (
  <span
    className={`inline-flex items-center gap-1 border-2 px-2 py-0.5 text-xs font-extrabold leading-tight ${STYLES[variant]} ${className}`}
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
