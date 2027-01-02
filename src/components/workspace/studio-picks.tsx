"use client";
import { useState } from "react";
import { WorkerStatus } from "../models/worker-status";
export function StudioPicks({
  assets,
}: {
  assets: { id: string; name: string; kind: string }[];
}) {
  const [pick, choose] = useState("");
  return (
    <section className="surface-glass mb-6 space-y-4 rounded-3xl p-5">
      <h2 className="text-2xl font-semibold">Content assets</h2>
      <WorkerStatus />
      <p>
        Pick a reference for this session. Cuts and rendering require your
        production PC.
      </p>
      {assets.length ? (
        <div className="grid gap-3 sm:grid-cols-3">
          {assets.map((a) => (
            <button
              type="button"
              key={a.id}
              aria-pressed={pick === a.id}
              className="rounded-2xl border border-border p-4 text-left break-words aria-pressed:border-primary aria-pressed:text-primary"
              onClick={() => choose(pick === a.id ? "" : a.id)}
            >
              <span className="block text-sm">{a.kind}</span>
              {a.name}
              <span className="block text-primary">
                {pick === a.id ? "Picked · cut on PC" : "Pick"}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <a
          href="#creative-references"
          className="inline-flex min-h-12 items-center underline"
        >
          Add a creative reference below
        </a>
      )}
      <a href="#studio-setup" className="workflow-bubble">
        Check PC setup
      </a>
    </section>
  );
}
