import React from "react";

export const DomainFlowLogo: React.FC<{ size?: number }> = ({ size = 32 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-label="DomainFlow Logo"
  >
    <rect width="36" height="36" rx="9" fill="#2563EB" />
    <circle cx="18" cy="18" r="10" stroke="white" strokeWidth="1.75" strokeOpacity="0.95" />
    <ellipse cx="18" cy="18" rx="4.5" ry="10" stroke="white" strokeWidth="1.5" strokeOpacity="0.85" />
    <path d="M8.5 14.5H27.5" stroke="white" strokeWidth="1.4" strokeOpacity="0.8" />
    <path d="M8.5 21.5H27.5" stroke="white" strokeWidth="1.4" strokeOpacity="0.8" />
    <circle cx="25.5" cy="10.5" r="2.5" fill="#93C5FD" stroke="#2563EB" strokeWidth="1.2" />
  </svg>
);
