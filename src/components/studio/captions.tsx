"use client";
import { useState } from "react";
import { StudioButton } from "./motion/button";
import {
  projectPath,
  studioRequest,
  timeLabel,
  type StudioProject,
} from "@/lib/studio/client-contracts";
export function StudioCaptions({
  project,
  onSaved,
  disabled,
}: {
  project: StudioProject;
  onSaved: () => Promise<void>;
  disabled: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const act = async (task: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError("");
    try {
      await task();
      await onSaved();
      setMessage(message);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Caption action failed.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
      <section className="studio-panel">
        <h2 className="mb-5">Make every word count.</h2>
        <form
          className="studio-form"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void act(
              () =>
                studioRequest(projectPath(project.id) + "/captions", "POST", f),
              "Captions imported.",
            );
          }}
        >
          <label>
            Import SRT captions
            <input
              type="file"
              name="file"
              accept=".srt"
              required
              disabled={disabled || busy}
            />
          </label>
          <StudioButton type="submit" disabled={disabled} busy={busy}>
            Import captions
          </StudioButton>
        </form>
        <form
          className="studio-form mt-8"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void act(
              () =>
                studioRequest(projectPath(project.id) + "/style", "PUT", {
                  color: f.get("color"),
                  size: Number(f.get("size")),
                  position: f.get("position"),
                }),
              "Caption style saved.",
            );
          }}
        >
          <label>
            Caption color
            <input
              name="color"
              type="color"
              defaultValue={project.style.color}
            />
          </label>
          <label>
            Caption size
            <input
              name="size"
              type="number"
              min={28}
              max={84}
              defaultValue={project.style.size}
              required
            />
          </label>
          <label>
            Caption position
            <select
              aria-label="Caption position"
              name="position"
              defaultValue={project.style.position}
            >
              <option value="bottom">Bottom</option>
              <option value="top">Top</option>
            </select>
          </label>
          <StudioButton
            type="submit"
            disabled={disabled}
            busy={busy}
            variant="outline"
          >
            Save caption style
          </StudioButton>
        </form>
        <div className="mt-6 flex flex-wrap gap-2">
          {["srt", "vtt", "ass", "txt", "json"].map((format) => (
            <a
              key={format}
              href={`${projectPath(project.id)}/captions/${format}`}
              className="studio-tag hover:text-primary"
            >
              {format}
            </a>
          ))}
        </div>
      </section>
      <section className="studio-panel">
        <h2>Transcript · {project.cues.length} cues</h2>
        <p className="mt-2">
          Edit a cue and save it explicitly. Your changes remain local.
        </p>
        {message && (
          <p role="status" className="mt-3 text-primary">
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-3 text-red-300">
            {error}
          </p>
        )}
        <div className="mt-5 grid max-h-[640px] gap-4 overflow-auto">
          {!project.cues.length ? (
            <div className="studio-empty">
              <p>Run clip discovery or import an SRT file to add captions.</p>
            </div>
          ) : (
            project.cues.map((cue, i) => (
              <form
                key={i}
                className="studio-form border-b border-border pb-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  const text = String(
                    new FormData(e.currentTarget).get("text") ?? "",
                  );
                  void act(
                    () =>
                      studioRequest(
                        `${projectPath(project.id)}/cues/${i}`,
                        "PUT",
                        { text },
                      ),
                    `Cue ${i + 1} saved.`,
                  );
                }}
              >
                <label>
                  <span className="font-mono text-xs text-muted-foreground">
                    {timeLabel(cue.start)} → {timeLabel(cue.end)}
                  </span>
                  <textarea
                    name="text"
                    aria-label={`Caption cue ${i + 1}`}
                    required
                    maxLength={1200}
                    defaultValue={cue.text}
                    disabled={disabled || busy}
                  />
                </label>
                <StudioButton
                  type="submit"
                  variant="ghost"
                  disabled={disabled || busy}
                >
                  Save cue {i + 1}
                </StudioButton>
              </form>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
