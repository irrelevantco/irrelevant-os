"use client";
import { useState, useEffect } from "react";
export function IrTransitionLoader({
  label = "Opening workspace…",
}: {
  label?: string;
}) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 150);
    return () => clearTimeout(timer);
  }, []);
  if (!visible) return null;
  return (
    <div className="reticle" role="status">
      <svg
        viewBox="0 0 80 80"
        width="64"
        height="64"
        aria-hidden
        fill="none"
        stroke="currentColor"
      >
        <circle cx="40" cy="40" r="27" opacity=".4" />
        <path d="M40 0v10m0 60v10M0 40h10m60 0h10" />
        <circle
          className="orbit"
          cx="40"
          cy="40"
          r="34"
          strokeWidth="2"
          strokeDasharray="36 17.4"
        />
        <path
          strokeWidth="4"
          d="M28 34v16m0-23v4m8 19V29h7a6 6 0 0 1 0 12h-7m7 0 7 9"
        />
      </svg>
      {label}
    </div>
  );
}
