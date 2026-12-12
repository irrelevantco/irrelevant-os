"use client";
import { Activity, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LayoutGroup, motion } from "motion/react";
import { useReducedMotion } from "@/components/interaction/preferences";
import {
  FolderOpen,
  Scissors,
  SlidersHorizontal,
  ListVideo,
  Plus,
  RefreshCw,
  ArrowUpRight,
  Play,
  CheckCircle2,
  Upload,
} from "lucide-react";
import { z } from "zod";
import { StudioButton } from "./motion/button";
import { StudioSkeleton } from "./motion/skeleton";
import { useStudioNotice } from "./motion/provider";
import { ProjectDialog, SourceUpload, ClipForm } from "./project-forms";
import { StudioTools } from "./tools";
import { StudioCaptions } from "./captions";
import { StudioJobs } from "./jobs";
import {
  projectSchema,
  jobSchema,
  studioRequest,
  studioBase,
  projectPath,
  timeLabel,
  type StudioProject,
  type StudioJob,
} from "@/lib/studio/client-contracts";
type Section = "projects" | "editor" | "tools" | "queue";
const sections = [
  { id: "projects", label: "Projects", icon: FolderOpen },
  { id: "editor", label: "Editor", icon: Scissors },
  { id: "tools", label: "Tools", icon: SlidersHorizontal },
  { id: "queue", label: "Render queue", icon: ListVideo },
] as const;
export function StudioEditor({
  defaultRatio = "9:16",
}: {
  defaultRatio?: "9:16" | "16:9" | "1:1";
}) {
  const query = useSearchParams();
  const section: Section =
    sections.find((s) => s.id === query.get("view"))?.id ?? "projects";
  const setSection = (next: Section) => {
    const url = new URL(window.location.href);
    url.searchParams.set("view", next);
    window.history.pushState(null, "", url.pathname + url.search + url.hash);
  };
  const [projects, setProjects] = useState<StudioProject[]>([]);
  const [jobs, setJobs] = useState<StudioJob[]>([]);
  const [project, setProject] = useState<StudioProject | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [selection, setSelection] = useState<string[]>([]);
  const [tab, setTab] = useState<"clips" | "captions">("clips");
  const [creating, setCreating] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const selectedProject = useRef<string | null>(null);
  const alive = useRef(true);
  const polling = useRef(false);
  const player = useRef<HTMLVideoElement>(null);
  const notify = useStudioNotice();
  const reduce = useReducedMotion();
  const refresh = useCallback(async (signal?: AbortSignal) => {
    const [p, j] = await Promise.all([
      studioRequest(studioBase + "/projects", "GET", undefined, signal),
      studioRequest(studioBase + "/jobs", "GET", undefined, signal),
    ]);
    if (!alive.current) return;
    setProjects(z.array(projectSchema).parse(p));
    setJobs(z.array(jobSchema).parse(j));
    const id = selectedProject.current;
    if (id) {
      const data = projectSchema.parse(
        await studioRequest(projectPath(id), "GET", undefined, signal),
      );
      if (alive.current && selectedProject.current === id) setProject(data);
    }
  }, []);
  useEffect(() => {
    alive.current = true;
    const controller = new AbortController();
    void refresh(controller.signal)
      .then(() => {
        if (alive.current) setReady(true);
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setError(
            e instanceof Error ? e.message : "Local Studio could not start.",
          );
          setReady(true);
        }
      });
    return () => {
      alive.current = false;
      controller.abort();
    };
  }, [refresh]);
  const working = jobs.some((j) => ["queued", "running"].includes(j.status));
  useEffect(() => {
    if (!working) return;
    const controller = new AbortController();
    const timer = setInterval(() => {
      if (document.hidden || polling.current) return;
      polling.current = true;
      void refresh(controller.signal)
        .catch((e) => {
          if (!controller.signal.aborted)
            setError(
              e instanceof Error ? e.message : "Queue refresh interrupted.",
            );
        })
        .finally(() => (polling.current = false));
    }, 2500);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [working, refresh]);
  const open = async (id: string) => {
    setBusy(true);
    setError("");
    selectedProject.current = id;
    try {
      const p = projectSchema.parse(await studioRequest(projectPath(id)));
      setProject(p);
      setSelected(p.clips[0]?.id ?? null);
      setSelection(
        p.clips.filter((c) => c.approval === "approved").map((c) => c.id),
      );
      setTab("clips");
      setSection("editor");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Project unavailable.");
    } finally {
      setBusy(false);
    }
  };
  const act = async (task: () => Promise<unknown>, success: string) => {
    setBusy(true);
    setError("");
    try {
      await task();
      await refresh();
      setMessage(success);
      notify(success);
    } catch (e) {
      const text = e instanceof Error ? e.message : "Action failed.";
      setError(text);
      notify(text, "error");
    } finally {
      setBusy(false);
    }
  };
  const currentClip = project?.clips.find((c) => c.id === selected);
  const analyzing = jobs.some(
    (j) =>
      j.project === project?.id &&
      j.type === "analyze" &&
      ["queued", "running"].includes(j.status),
  );
  const save = async () => {
    await refresh();
  };
  if (!ready) return <StudioSkeleton layout="editor" />;
  return (
    <section className="native-studio" aria-label="iRRELEVANT Studio editor">
      <div className="studio-toolbar">
        <LayoutGroup id="studio-production-tabs">
          <nav className="studio-tabs" aria-label="Production tools">
            {sections.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-current={section === id ? "page" : undefined}
                onClick={() => setSection(id)}
                className="relative isolate"
              >
                <Icon size={14} />
                {label}
                {section === id && (
                  <motion.span
                    layoutId="production-tab"
                    aria-hidden="true"
                    className="absolute inset-0 -z-10 rounded-full bg-primary/10"
                    transition={
                      reduce
                        ? { duration: 0.15 }
                        : { type: "spring", stiffness: 500, damping: 40 }
                    }
                  />
                )}
              </button>
            ))}
          </nav>
        </LayoutGroup>
        <div className="studio-toolbar-actions">
          <span className="flex items-center gap-2 text-[10px] text-muted-foreground">
            <span className="studio-status-dot" />
            Local PC processing
          </span>
          <StudioButton
            variant="ghost"
            aria-label="Refresh Studio"
            className="!min-w-9 !px-2"
            busy={busy}
            onClick={() => void act(() => refresh(), "Studio refreshed.")}
          >
            <RefreshCw size={14} />
          </StudioButton>
          <StudioButton onClick={() => setCreating(true)}>
            <Plus size={14} />
            New project
          </StudioButton>
        </div>
      </div>
      {error && (
        <div className="studio-message error" role="alert">
          {error}
          <button
            type="button"
            className="ml-3 underline"
            onClick={() => void act(() => refresh(), "Connection restored.")}
          >
            Try again
          </button>
          <a
            className="ml-3 underline"
            href="https://github.com/irrelevantco/irrelevant-os/blob/main/docs/STUDIO.md"
            target="_blank"
            rel="noreferrer"
          >
            Runtime setup
          </a>
        </div>
      )}
      {message && (
        <p role="status" className="sr-only">
          {message}
        </p>
      )}
      {section === "projects" && (
        <>
          <div className="studio-hero">
            <div className="studio-hero-grid" />
            <p className="eyebrow text-primary">
              iRRELEVANT OS / Creative production
            </p>
            <h2>
              One workspace.
              <br />
              <span>Every side of your business.</span>
            </h2>
            <p>
              Turn your footage into a thoughtful content package. Projects,
              clips and captions live alongside your clients and team.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <StudioButton onClick={() => setCreating(true)}>
                <Plus size={15} />
                Start a project
              </StudioButton>
              <StudioButton
                variant="outline"
                onClick={() => setSection("tools")}
              >
                Explore editing tools
                <ArrowUpRight size={14} />
              </StudioButton>
            </div>
          </div>
          <div className="studio-section-head mt-8">
            <h2 className="text-lg font-semibold">
              Your production library{" "}
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                {projects.length} projects
              </span>
            </h2>
            <button
              type="button"
              className="studio-action-link text-xs text-primary"
              onClick={() =>
                void act(
                  () => studioRequest("/api/studio/sync", "POST"),
                  "Project names synced.",
                )
              }
            >
              Sync project names <span className="studio-arrow">→</span>
            </button>
          </div>
          {!projects.length ? (
            <div className="studio-empty">
              <FolderOpen className="text-primary" size={28} />
              <h3>Start with something worth sharing.</h3>
              <p>
                Create a project, bring in a source, and shape your first clip.
                No model usage credits are needed.
              </p>
              <StudioButton variant="outline" onClick={() => setCreating(true)}>
                Create your first project
              </StudioButton>
            </div>
          ) : (
            <div className="studio-projects">
              {projects.map((p) => (
                <div key={p.id}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void open(p.id)}
                    className="studio-project-card"
                  >
                    <span className="project-tile">
                      <FolderOpen size={18} />
                    </span>
                    <strong>{p.name}</strong>
                    <small>
                      {p.client || "Personal project"} · {p.contentType}
                    </small>
                    <div className="flex w-full items-center justify-between">
                      <span className="studio-tag">
                        {p.source
                          ? `${p.clipCount ?? p.clips.length} clips`
                          : "Add a source"}
                      </span>
                      <ArrowUpRight
                        className="text-muted-foreground"
                        size={15}
                      />
                    </div>
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      {section === "editor" &&
        (!project ? (
          <div className="studio-empty">
            <Scissors size={28} className="text-primary" />
            <h2>Choose what you want to shape.</h2>
            <p>Open a project from the library or create a new one.</p>
            <StudioButton
              variant="outline"
              onClick={() => setSection("projects")}
            >
              Open projects
            </StudioButton>
          </div>
        ) : (
          <>
            <div className="studio-section-head">
              <div>
                <p className="eyebrow text-muted-foreground">
                  Production / {project.client || "Personal project"}
                </p>
                <h2 className="mt-2 text-2xl">{project.name}</h2>
              </div>
              <span className="studio-tag">{project.contentType}</span>
            </div>
            {!project.source ? (
              <SourceUpload
                project={project}
                onUploaded={async () => {
                  await refresh();
                  notify("Source imported. Clip discovery is queued.");
                }}
              />
            ) : (
              <>
                <div className="mb-5 flex flex-wrap items-center gap-2">
                  <StudioButton
                    variant={tab === "clips" ? "primary" : "outline"}
                    onClick={() => setTab("clips")}
                  >
                    Clips & framing
                  </StudioButton>
                  <StudioButton
                    variant={tab === "captions" ? "primary" : "outline"}
                    onClick={() => setTab("captions")}
                  >
                    Captions & transcript
                  </StudioButton>
                  <span className="ml-auto max-w-full truncate text-xs text-muted-foreground">
                    {project.source} ·{" "}
                    {timeLabel(project.metadata?.duration ?? 0)}
                  </span>
                </div>
                {tab === "captions" ? (
                  <StudioCaptions
                    project={project}
                    onSaved={save}
                    disabled={analyzing}
                  />
                ) : (
                  <div className="studio-editor-grid">
                    <div className="grid gap-5">
                      <section className="studio-panel">
                        {project.proxy ? (
                          <video
                            ref={player}
                            className="studio-player"
                            src={`${projectPath(project.id)}/media/proxy.mp4?rev=${encodeURIComponent(project.updated)}`}
                            controls
                            preload="metadata"
                          >
                            <track
                              key={project.updated}
                              kind="captions"
                              srcLang="en"
                              label="Project captions"
                              src={`${projectPath(project.id)}/captions/vtt?track=true&rev=${encodeURIComponent(project.updated)}`}
                            />
                          </video>
                        ) : (
                          <div className="studio-empty aspect-video">
                            <Play size={28} className="text-primary" />
                            <p>
                              {analyzing
                                ? "Preparing your preview and transcript…"
                                : "Preview unavailable. Run clip discovery to create one."}
                            </p>
                          </div>
                        )}
                        <div className="mt-4 flex flex-wrap items-end gap-3">
                          <label className="text-xs text-muted-foreground">
                            Suggested clips
                            <select
                              id="studio-suggestions"
                              defaultValue="5"
                              className="ml-2 rounded border border-border bg-background p-2"
                            >
                              {[3, 5, 10, 20].map((n) => (
                                <option key={n}>{n}</option>
                              ))}
                            </select>
                          </label>
                          <StudioButton
                            busy={busy || analyzing}
                            variant="outline"
                            onClick={() => {
                              if (
                                project.transcribed &&
                                !window.confirm(
                                  "Regenerate the transcript and clip suggestions? This replaces generated clip selections. Export your edits first.",
                                )
                              )
                                return;
                              void act(
                                () =>
                                  studioRequest(
                                    projectPath(project.id) + "/analyze",
                                    "POST",
                                    {
                                      count: Number(
                                        (
                                          document.getElementById(
                                            "studio-suggestions",
                                          ) as HTMLSelectElement
                                        )?.value ?? 5,
                                      ),
                                    },
                                  ),
                                "Clip discovery queued.",
                              );
                            }}
                          >
                            Find clips
                          </StudioButton>
                          <span className="text-[10px] text-muted-foreground">
                            Local Whisper · editorial rules
                          </span>
                        </div>
                      </section>
                      <section className="studio-panel">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <h2>{project.clips.length} editable clips</h2>
                          <StudioButton
                            variant="ghost"
                            onClick={() => setSelected(null)}
                            disabled={analyzing}
                          >
                            <Plus size={14} />
                            Add a clip
                          </StudioButton>
                        </div>
                        <p className="mt-2">
                          Select clips for your export. Approval here is
                          independent of outreach approvals.
                        </p>
                        <div className="studio-clip-list">
                          {!project.clips.length ? (
                            <p className="p-4">
                              Find clips automatically or add your own range.
                            </p>
                          ) : (
                            project.clips.map((c) => (
                              <div
                                key={c.id}
                                className="studio-clip-row"
                                data-selected={selected === c.id}
                              >
                                <input
                                  aria-label={`Include ${c.title} in render batch`}
                                  type="checkbox"
                                  checked={selection.includes(c.id)}
                                  disabled={
                                    c.approval === "rejected" || analyzing
                                  }
                                  onChange={(e) =>
                                    setSelection((s) =>
                                      e.target.checked
                                        ? [...s, c.id]
                                        : s.filter((id) => id !== c.id),
                                    )
                                  }
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelected(c.id);
                                    if (player.current)
                                      player.current.currentTime = c.start;
                                  }}
                                >
                                  {c.title}
                                  <small>
                                    {timeLabel(c.start)} → {timeLabel(c.end)} ·{" "}
                                    {c.ratio}
                                  </small>
                                </button>
                                <span className={`studio-tag ${c.approval}`}>
                                  {c.approval}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                        <div className="mt-5 flex flex-wrap gap-2">
                          <StudioButton
                            variant="outline"
                            disabled={analyzing}
                            onClick={() =>
                              setSelection(
                                project.clips
                                  .filter((c) => c.approval === "approved")
                                  .map((c) => c.id),
                              )
                            }
                          >
                            <CheckCircle2 size={14} />
                            Select approved
                          </StudioButton>
                          <StudioButton
                            busy={busy}
                            disabled={!selection.length || analyzing}
                            onClick={() =>
                              void act(async () => {
                                await studioRequest(
                                  projectPath(project.id) + "/render",
                                  "POST",
                                  {
                                    clips: selection.filter((id) =>
                                      project.clips.some(
                                        (c) =>
                                          c.id === id &&
                                          c.approval !== "rejected",
                                      ),
                                    ),
                                  },
                                );
                                setSection("queue");
                              }, "Render queued.")
                            }
                          >
                            Render selected ({selection.length})
                          </StudioButton>
                        </div>
                      </section>
                    </div>
                    <section className="studio-panel">
                      <h2 className="mb-5">
                        {currentClip ? "Shape this clip." : "Set your own cut."}
                      </h2>
                      <ClipForm
                        defaultRatio={defaultRatio}
                        key={currentClip?.id ?? `new-${project.id}`}
                        clip={currentClip}
                        project={project}
                        disabled={analyzing}
                        getPlayhead={() => player.current?.currentTime ?? 0}
                        onSaved={save}
                      />
                    </section>
                  </div>
                )}
              </>
            )}
          </>
        ))}
      <Activity mode={section === "tools" ? "visible" : "hidden"}>
        <StudioTools
          onQueued={async () => {
            await refresh();
            setSection("queue");
            notify("Editing tool queued.");
          }}
        />
      </Activity>
      {section === "queue" && <StudioJobs jobs={jobs} onChange={save} />}
      <div className="mt-7 flex flex-wrap justify-between gap-3 border-t border-border pt-4 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-2">
          <Upload size={12} />
          Media stays on this PC. Project names sync to your workspace.
        </span>
        <span>
          {jobs.filter((j) => ["queued", "running"].includes(j.status)).length}{" "}
          active jobs · no automatic publishing
        </span>
      </div>
      <ProjectDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(id) => {
          void act(async () => {
            await open(id);
          }, "Project created.");
        }}
      />
    </section>
  );
}
