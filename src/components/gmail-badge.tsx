"use client";
import { useState, useEffect } from "react";
export function GmailBadge() {
  const [label, setLabel] = useState("Checking Gmail…");
  useEffect(() => {
    let live = true;
    async function check() {
      if (document.hidden) return;
      try {
        const response = await fetch("/api/integrations/google/status", {
          cache: "no-store",
        });
        if (!response.ok) throw Error();
        const data = await response.json();
        if (live)
          setLabel(
            data.state === "connected" && data.sender_email
              ? "Gmail Connected · " + data.sender_email
              : data.state === "disconnected"
                ? "Gmail disconnected"
                : "Verify Gmail",
          );
      } catch {
        if (live) setLabel("Gmail unavailable");
      }
    }
    void check();
    window.addEventListener("focus", check);
    const timer = setInterval(check, 30000);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, []);
  return (
    <span
      role="status"
      data-online={label.startsWith("Gmail Connected")}
      title={label}
    >
      <span className="status-detail">{label}</span>
    </span>
  );
}
