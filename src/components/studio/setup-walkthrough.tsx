"use client";
import { WorkerStatus } from "../models/worker-status";
import { StepTransition } from "../ui/StepTransition";
import { Recap } from "@/components/workspace/recap";
import { useState } from "react";
import { PCSetupGuide } from "@/components/pc-setup-guide";
import { StudioButton } from "./motion/button";

export function StudioWalkthrough({ local }: { local: boolean }) {
  const [step, setStep] = useState(0);
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState("");
  const steps = ["Connect your PC", "Check Studio", "Make your first clip"];
  return (
    <>
      <Recap
        active={step}
        onSelect={(next) => {
          const setup = document.getElementById("studio-setup");
          if (setup instanceof HTMLDetailsElement) setup.open = true;
          setStep(next);
        }}
        chapters={[
          {
            label: "Connect",
            detail: "Connect your production PC",
            action: "Open setup",
            href: "#studio-setup",
          },
          {
            label: "Check Studio",
            detail: "Verify the local editing tools",
            action: "View checks",
            href: "#studio-setup",
          },
          {
            label: "First clip",
            detail: "Build a clip from your own footage",
            action: "Start a clip",
            href: "#studio-setup",
          },
        ]}
      />
      {!local && <WorkerStatus />}
      <details
        id="studio-setup"
        open
        className="mb-6 rounded-xl border border-primary/25 bg-card p-5"
      >
        <summary className="min-h-11 cursor-pointer font-semibold">
          Studio setup walkthrough
        </summary>
        <p className="my-3 text-sm text-muted-foreground">
          One workspace for projects, editing and render jobs. Setup never sends
          content or downloads a model automatically.
        </p>
        <StepTransition step={step} tab>
          <section
            aria-label={steps[step]}
            className="max-w-3xl space-y-4 text-sm leading-6"
          >
            {step === 0 &&
              (local ? (
                <>
                  <h2 className="font-semibold">
                    PC features are enabled in this session.
                  </h2>
                  <p className="text-muted-foreground">
                    Your editor is inside the Studio tab below. You can sync
                    project names to your phone while media stays on this PC. No
                    second account is required.
                  </p>
                  <StudioButton onClick={() => setStep(1)}>
                    Check my Studio
                  </StudioButton>
                </>
              ) : (
                <PCSetupGuide showStudioLink={false} />
              ))}
            {step === 1 && (
              <>
                <h2 className="font-semibold">Check your editing tools</h2>
                <p>
                  Check whether this PC can open the editor. Your files stay on
                  your PC.
                </p>
                <details>
                  <summary>Advanced · Editing requirements</summary>
                  <p className="text-muted-foreground">
                    An existing CUT runtime can be reused. A fresh PC needs
                    Python 3.12, the locked CUT dependencies and FFmpeg. Speech
                    transcription also needs a downloaded Whisper model; caption
                    import and manual editing do not transcribe audio.
                  </p>
                </details>
                <StudioButton
                  disabled={!local}
                  busy={checking}
                  onClick={async () => {
                    setChecking(true);
                    setResult("");
                    try {
                      const response = await fetch(
                        "/api/studio/engine/api/session",
                        {
                          cache: "no-store",
                          signal: AbortSignal.timeout(20000),
                        },
                      );
                      if (!response.ok)
                        throw Error(
                          "Studio could not start. Follow runtime setup below, restart the bundled app and check again.",
                        );
                      setResult(
                        "Local Studio worker responded. This checks the connection; transcription and export still need their runtime dependencies and a test project.",
                      );
                    } catch (e) {
                      setResult(
                        e instanceof Error
                          ? e.message
                          : "Studio connection check failed.",
                      );
                    } finally {
                      setChecking(false);
                    }
                  }}
                >
                  Check local Studio connection
                </StudioButton>
                {!local && (
                  <p className="text-muted-foreground">
                    Open the bundled PC workspace in step 1 to run this check.
                    The phone host cannot connect to PC files.
                  </p>
                )}
                {result && <p role="status">{result}</p>}
                <details>
                  <summary>Advanced · Windows installation</summary>
                  <a
                    className="inline-flex min-h-11 items-center text-primary underline"
                    target="_blank"
                    rel="noopener noreferrer"
                    href="https://github.com/irrelevantco/irrelevant-os/blob/main/docs/STUDIO.md#windows-runtime"
                  >
                    Open Windows runtime setup ↗
                  </a>
                  <p className="text-xs text-muted-foreground">
                    Runtime setup is a separate, reviewed installation. No paid
                    service or background install is activated here.
                  </p>
                </details>
                <StudioButton variant="ghost" onClick={() => setStep(2)}>
                  Show the editing steps
                </StudioButton>
              </>
            )}
            {step === 2 && (
              <>
                <h2 className="font-semibold">
                  From source footage to a reviewed export
                </h2>
                <ol className="list-decimal space-y-2 pl-5">
                  <li>
                    In Projects, choose New project and name the client or
                    personal project.
                  </li>
                  <li>
                    Upload footage you are authorized to use. Open Editor to
                    preview the source.
                  </li>
                  <li>
                    Import captions or run local transcription. Review text and
                    create clip ranges.
                  </li>
                  <li>
                    Approve the selected clips, queue a render and download the
                    completed exports from Render queue.
                  </li>
                </ol>
                {local ? (
                  <a
                    href="#studio-editor"
                    className="inline-flex min-h-11 items-center text-primary underline"
                  >
                    Open the integrated editor ↓
                  </a>
                ) : (
                  <p className="text-muted-foreground">
                    Editing runs in this same Studio tab after you open the
                    bundled PC workspace. Here you can review synced project
                    names with the PC off.
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  Existing standalone CUT libraries stay separate. Import
                  authorized sources into OS; this does not automatically
                  migrate old projects or publish exports.
                </p>
              </>
            )}
          </section>
        </StepTransition>
      </details>
    </>
  );
}
