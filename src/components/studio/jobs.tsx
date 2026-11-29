"use client";
import { useState } from "react";
import { Download, CheckCircle2, Clock3 } from "lucide-react";
import { StudioButton } from "./motion/button";
import {
  studioBase,
  studioRequest,
  type StudioJob,
} from "@/lib/studio/client-contracts";
export function StudioJobs({
  jobs,
  onChange,
}: {
  jobs: StudioJob[];
  onChange: () => Promise<void>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  async function control(id: string, action: string) {
    setBusy(id);
    setError("");
    try {
      await studioRequest(`${studioBase}/jobs/${id}/${action}`, "POST");
      await onChange();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Job action failed.");
    } finally {
      setBusy(null);
    }
  }
  return (
    <section className="studio-panel">
      <div className="studio-section-head">
        <div>
          <p className="eyebrow text-muted-foreground">
            Production / Local worker
          </p>
          <h2 className="mt-2">Work in motion.</h2>
        </div>
        <Clock3 size={20} className="text-primary" />
      </div>
      <p>
        One local job at a time. Completed files are ready to download; nothing
        is published automatically.
      </p>
      {error && (
        <p role="alert" className="text-red-300">
          {error}
        </p>
      )}
      {!jobs.length ? (
        <div className="studio-empty mt-6">
          <CheckCircle2 className="text-primary" size={26} />
          <h3>Your queue is clear.</h3>
          <p>Import a source or run an editing tool to begin.</p>
        </div>
      ) : (
        jobs.slice(0, 50).map((j) => (
          <article className="studio-job" key={j.id}>
            <div className="flex items-center justify-between gap-3">
              <h3>
                {j.type === "analyze"
                  ? "Clip discovery"
                  : j.type === "tool"
                    ? "Editing tool"
                    : "Video render"}
              </h3>
              <span className={`studio-tag ${j.status}`}>{j.status}</span>
            </div>
            <p>
              {j.stage}
              {typeof j.progress === "number" ? ` · ${j.progress}%` : ""}
            </p>
            {["queued", "running"].includes(j.status) && (
              <div
                role="progressbar"
                aria-label="Job progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={j.progress ?? undefined}
                className="studio-progress"
              >
                <span
                  style={{
                    transform: `scaleX(${typeof j.progress === "number" ? Math.min(100, Math.max(0, j.progress)) / 100 : 0.12})`,
                  }}
                />
              </div>
            )}
            {j.note && <p>{j.note}</p>}
            {j.error && <p className="text-red-300">{j.error}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {["queued", "running"].includes(j.status) && (
                <StudioButton
                  busy={busy === j.id}
                  variant="outline"
                  onClick={() => void control(j.id, "cancel")}
                >
                  Cancel job
                </StudioButton>
              )}
              {["failed", "cancelled"].includes(j.status) && (
                <StudioButton
                  busy={busy === j.id}
                  variant="outline"
                  onClick={() => void control(j.id, "retry")}
                >
                  Retry job
                </StudioButton>
              )}
              {j.status === "complete" && j.type === "render" && (
                <a
                  className="studio-button studio-button-primary"
                  href={`${studioBase}/jobs/${j.id}/files/content-package.zip`}
                >
                  <Download size={14} />
                  Download package
                </a>
              )}
              {j.status === "complete" &&
                j.exports.map((f, i) => (
                  <a
                    key={i}
                    className="studio-button studio-button-outline"
                    href={`${studioBase}/jobs/${j.id}/files/${encodeURIComponent(f.name ?? f.video ?? "")}`}
                  >
                    <Download size={14} />
                    {f.title ?? "Download file"}
                  </a>
                ))}
            </div>
          </article>
        ))
      )}
    </section>
  );
}
