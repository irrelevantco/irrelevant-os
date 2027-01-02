"use client";
import { useEffect, useState } from "react";
import { workerOnline } from "@/lib/models/contracts";
export function WorkerStatus({
  onStatus,
}: { onStatus?: (online: boolean) => void } = {}) {
  const [online, setOnline] = useState(false);
  useEffect(() => {
    onStatus?.(online);
  }, [online, onStatus]);
  useEffect(() => {
    let alive = true;
    const check = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch("/api/agent/models", { cache: "no-store" });
        if (!r.ok) throw Error("Worker status unavailable");
        const data = await r.json();
        if (alive)
          setOnline(
            data.workers.some(
              (w: {
                last_heartbeat: string | null;
                revoked_at: string | null;
              }) => workerOnline(w.last_heartbeat, w.revoked_at),
            ),
          );
      } catch {
        if (alive) setOnline(false);
      }
    };
    void check();
    const timer = setInterval(check, 30000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);
  return (
    <span
      className="text-xs text-muted-foreground"
      role="status"
      data-online={online}
      title={online ? "PC Worker Online" : "PC Worker Offline"}
    >
      <span className="status-detail">
        {online ? "PC Worker Online" : "PC Worker Offline"}
        <span className="worker-detail">
          {online ? "" : " — Connect your PC for local preparation"}
        </span>
      </span>
    </span>
  );
}
