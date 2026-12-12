"use client";
import { useEffect, useRef, useState } from "react";
import { X, Upload, FolderPlus } from "lucide-react";
import { useDialogMotion } from "@/components/interaction/controls";
import { StudioButton } from "./motion/button";
import {
  projectPath,
  studioRequest,
  studioBase,
  type StudioProject,
  type StudioClip,
} from "@/lib/studio/client-contracts";
export function ProjectDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const dialog = useDialogMotion(open);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <dialog
      ref={dialog}
      className="studio-dialog"
      aria-labelledby="new-project-heading"
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose();
        }
      }}
    >
      <div className="studio-section-head">
        <div>
          <p className="eyebrow text-muted-foreground">
            Production / New project
          </p>
          <h2 id="new-project-heading" className="mt-2">
            Make room for your next idea.
          </h2>
        </div>
        <button type="button" aria-label="Close new project" onClick={onClose}>
          <X size={18} />
        </button>
      </div>
      <form
        className="studio-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = e.currentTarget;
          setBusy(true);
          setError("");
          try {
            const result = await studioRequest(
              studioBase + "/projects",
              "POST",
              Object.fromEntries(new FormData(f)),
            );
            f.reset();
            onCreated(result.id);
            onClose();
          } catch (e) {
            setError(
              e instanceof Error ? e.message : "Could not create project.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Project name
          <input
            autoFocus
            name="name"
            required
            maxLength={100}
            placeholder="e.g. A new point of view"
          />
        </label>
        <div className="studio-form-grid">
          <label>
            Client
            <input name="client" maxLength={100} />
          </label>
          <label>
            Artist
            <input name="artist" maxLength={100} />
          </label>
        </div>
        <details>
          <summary className="cursor-pointer text-xs text-muted-foreground">
            Campaign and content format
          </summary>
          <div className="studio-form-grid mt-4">
            <label>
              Campaign
              <input name="campaign" maxLength={100} />
            </label>
            <label>
              Content type
              <select
                aria-label="Content type"
                name="contentType"
                defaultValue="Video"
              >
                {["Video", "Podcast", "Interview", "Music", "Social"].map(
                  (x) => (
                    <option key={x}>{x}</option>
                  ),
                )}
              </select>
            </label>
          </div>
        </details>
        {error && (
          <p role="alert" className="text-sm text-red-300">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <StudioButton type="button" variant="ghost" onClick={onClose}>
            Cancel
          </StudioButton>
          <StudioButton type="submit" busy={busy}>
            <FolderPlus size={15} />
            Create project
          </StudioButton>
        </div>
      </form>
    </dialog>
  );
}
export function SourceUpload({
  project,
  onUploaded,
}: {
  project: StudioProject;
  onUploaded: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const count = useRef<HTMLSelectElement>(null);
  const transfer = useRef<XMLHttpRequest | null>(null);
  useEffect(() => () => transfer.current?.abort(), []);
  const upload = async (f?: File) => {
    if (!f || busy) return;
    if (f.size > 4 * 1024 ** 3) {
      setError("Choose a source under 4 GiB.");
      return;
    }
    setBusy(true);
    setError("");
    setProgress(null);
    const data = new FormData();
    data.set("file", f);
    data.set("count", count.current?.value ?? "5");
    try {
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        transfer.current = xhr;
        xhr.open("POST", projectPath(project.id) + "/source");
        xhr.setRequestHeader("X-Cut-Request", "studio");
        xhr.responseType = "json";
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) setProgress(e.loaded / e.total);
        };
        xhr.onload = () =>
          xhr.status === 202
            ? resolve()
            : reject(
                Error(
                  xhr.response?.detail ??
                    "Source import failed. Check the file and local runtime.",
                ),
              );
        xhr.onerror = () =>
          reject(Error("Connection interrupted during upload."));
        xhr.onabort = () => reject(Error("Upload cancelled."));
        xhr.send(data);
      });
      await onUploaded();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed.");
    } finally {
      setBusy(false);
      transfer.current = null;
      if (file.current) file.current.value = "";
    }
  };
  return (
    <div
      className="studio-dropzone"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        void upload(e.dataTransfer.files[0]);
      }}
    >
      <Upload size={26} strokeWidth={1.3} className="text-primary" />
      <h2>Your source. A new direction.</h2>
      <p>
        Drop footage or audio here. Your file stays on this PC.
        <br />
        MP4, MOV, MKV, WAV, MP3 or FLAC · up to 4 GiB.
      </p>
      <label className="text-xs text-muted-foreground">
        Suggested clips{" "}
        <select
          ref={count}
          className="ml-2 rounded border border-border bg-background p-2"
          defaultValue="5"
        >
          {[3, 5, 10, 20].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <input
        ref={file}
        type="file"
        accept="video/*,audio/*,.mkv,.flac"
        className="sr-only"
        aria-label="Source media"
        onChange={(e) => void upload(e.target.files?.[0])}
      />
      <StudioButton
        type="button"
        busy={busy}
        onClick={() => file.current?.click()}
      >
        {busy
          ? progress === 1
            ? "Checking source…"
            : "Importing source…"
          : "Choose source"}
      </StudioButton>
      {busy && (
        <>
          <div
            className="studio-progress w-56"
            role="progressbar"
            aria-label="Source upload"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={
              progress === null ? undefined : Math.round(progress * 100)
            }
          >
            <span style={{ transform: `scaleX(${progress ?? 0.15})` }} />
          </div>
          <StudioButton
            variant="ghost"
            onClick={() => transfer.current?.abort()}
          >
            Cancel upload
          </StudioButton>
        </>
      )}
      {error && (
        <p role="alert" className="text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
export function ClipForm({
  defaultRatio = "9:16",
  clip,
  project,
  disabled,
  onSaved,
  getPlayhead,
}: {
  defaultRatio?: "9:16" | "16:9" | "1:1";
  clip?: StudioClip;
  project: StudioProject;
  disabled: boolean;
  onSaved: () => Promise<void>;
  getPlayhead?: () => number;
}) {
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const inPoint = useRef<HTMLInputElement>(null);
  const outPoint = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  return (
    <form
      className="studio-form"
      onChange={() => setSaved(false)}
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        setError("");
        try {
          await studioRequest(
            projectPath(project.id) + "/clips" + (clip ? `/${clip.id}` : ""),
            clip ? "PUT" : "POST",
            {
              title: f.get("title"),
              start: Number(f.get("start")),
              end: Number(f.get("end")),
              ratio: f.get("ratio"),
              framing: f.get("framing"),
              approval: f.get("approval"),
              captions: f.get("captions") === "on",
            },
          );
          await onSaved();
          setSaved(true);
        } catch (e) {
          setError(e instanceof Error ? e.message : "Clip could not save.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <fieldset disabled={disabled || busy} className="grid gap-4">
        <label>
          Clip title
          <input
            name="title"
            required
            maxLength={120}
            defaultValue={clip?.title ?? "A new perspective"}
          />
        </label>
        <div className="studio-form-grid">
          <label>
            In point (seconds)
            <input
              name="start"
              ref={inPoint}
              type="number"
              step=".001"
              min={0}
              max={project.metadata?.duration}
              defaultValue={clip?.start ?? 0}
              required
            />
          </label>
          <label>
            Out point (seconds)
            <input
              name="end"
              ref={outPoint}
              type="number"
              step=".001"
              min={0.35}
              max={project.metadata?.duration}
              defaultValue={
                clip?.end ?? Math.min(30, project.metadata?.duration ?? 30)
              }
              required
            />
          </label>
        </div>
        {getPlayhead && (
          <div className="flex flex-wrap gap-2">
            <StudioButton
              type="button"
              variant="ghost"
              onClick={() => {
                if (inPoint.current)
                  inPoint.current.value = (
                    Math.round(getPlayhead() * 1000) / 1000
                  ).toString();
                setSaved(false);
              }}
            >
              Use playhead for in
            </StudioButton>
            <StudioButton
              type="button"
              variant="ghost"
              onClick={() => {
                if (outPoint.current)
                  outPoint.current.value = (
                    Math.round(getPlayhead() * 1000) / 1000
                  ).toString();
                setSaved(false);
              }}
            >
              Use playhead for out
            </StudioButton>
          </div>
        )}
        <div className="studio-form-grid">
          <label>
            Aspect ratio
            <select
              aria-label="Aspect ratio"
              name="ratio"
              defaultValue={clip?.ratio ?? defaultRatio}
            >
              <option value="9:16">9:16 · Vertical</option>
              <option value="16:9">16:9 · Landscape</option>
              <option value="1:1">1:1 · Square</option>
            </select>
          </label>
          <label>
            Framing
            <select
              aria-label="Framing"
              name="framing"
              defaultValue={clip?.framing ?? "crop"}
            >
              <option value="crop">Center crop</option>
              <option value="fit">Fit with bars</option>
            </select>
          </label>
        </div>
        <label>
          Clip approval
          <select
            aria-label="Clip approval"
            name="approval"
            defaultValue={clip?.approval ?? "pending"}
          >
            <option value="pending">Pending review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </label>
        <label className="check">
          <input
            name="captions"
            type="checkbox"
            defaultChecked={clip?.captions ?? true}
          />
          Burn captions into the video
        </label>
        <StudioButton type="submit" busy={busy} success={saved}>
          {clip ? "Save clip" : "Add clip"}
        </StudioButton>
      </fieldset>
      {typeof clip?.score === "number" && (
        <p className="text-xs text-muted-foreground">
          Editorial ranking: {clip.score}/100 · a rule-based selection aid.
        </p>
      )}
      {clip?.reason && (
        <p className="text-xs text-muted-foreground">{clip.reason}</p>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-300">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="text-xs text-primary">
          Clip saved.
        </p>
      )}
    </form>
  );
}
