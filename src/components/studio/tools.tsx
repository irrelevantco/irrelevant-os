"use client";
import { useState } from "react";
import {
  WandSparkles,
  AudioLines,
  Clapperboard,
  Activity,
  FileCode2,
  MoveRight,
} from "lucide-react";
import { StudioButton } from "./motion/button";
import { studioRequest, studioBase } from "@/lib/studio/client-contracts";
const groups = [
  { name: "Video", tools: ["quality", "slow", "blur"] },
  { name: "Audio", tools: ["audio"] },
  { name: "Timing", tools: ["beats"] },
  { name: "Conversion", tools: ["ae"] },
];
const choices = [
  {
    id: "quality",
    name: "Quality Boost",
    detail: "Denoise, sharpen and scale.",
    icon: WandSparkles,
  },
  {
    id: "slow",
    name: "Smooth Slow-Mo",
    detail: "Frame interpolation and audio timing.",
    icon: Clapperboard,
  },
  {
    id: "blur",
    name: "Motion Blur",
    detail: "Blend frames for a softer trail.",
    icon: MoveRight,
  },
  {
    id: "audio",
    name: "Audio Studio",
    detail: "Speed, bass, reverb and fades.",
    icon: AudioLines,
  },
  {
    id: "beats",
    name: "Beat Marker",
    detail: "Export timing markers and AE scripts.",
    icon: Activity,
  },
  {
    id: "ae",
    name: "AE File Converter",
    detail: "Supported AEP/FFX header conversion.",
    icon: FileCode2,
  },
];
const number = (
  name: string,
  label: string,
  value: number,
  min: number,
  max: number,
  step = 1,
) => (
  <label key={name}>
    {label}
    <input
      name={name}
      type="number"
      min={min}
      max={max}
      step={step}
      defaultValue={value}
      required
    />
  </label>
);
export function StudioTools({ onQueued }: { onQueued: () => Promise<void> }) {
  const [selected, setSelected] = useState("quality");
  const group = groups.find((g) => g.tools.includes(selected))!;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [expression, setExpression] = useState("");
  const [expressionPreset, setExpressionPreset] = useState("wiggle");
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(240px,.8fr)_minmax(0,1.4fr)]">
      <div className="grid content-start gap-3">
        <div
          role="group"
          aria-label="Production tool groups"
          className="flex flex-wrap gap-2"
        >
          {groups.map((g) => (
            <button
              type="button"
              key={g.name}
              className="workflow-bubble"
              aria-pressed={g === group}
              onClick={() => {
                setSelected(g.tools[0]);
                setError("");
              }}
            >
              {g.name}
            </button>
          ))}
        </div>
        {choices
          .filter((tool) => group.tools.includes(tool.id))
          .map(({ id, name, detail, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setSelected(id);
                setError("");
              }}
              aria-pressed={id === selected}
              className={`studio-project-card ${selected === id ? "!border-primary/50" : ""}`}
            >
              <span className="project-tile">
                <Icon size={18} />
              </span>
              <strong>{name}</strong>
              <small>{detail}</small>
            </button>
          ))}
      </div>
      <section className="studio-panel">
        <div className="studio-section-head">
          <div>
            <p className="eyebrow text-muted-foreground">
              CUT / Local editing tools
            </p>
            <h2 className="mt-2">
              {choices.find((t) => t.id === selected)?.name}
            </h2>
          </div>
        </div>
        <form
          key={selected}
          className="studio-form"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            const f = new FormData(e.currentTarget);
            const file = f.get("file");
            if (
              !(file instanceof File) ||
              file.size > (selected === "ae" ? 128 * 1024 ** 2 : 4 * 1024 ** 3)
            ) {
              setError(
                selected === "ae"
                  ? "Choose an AE file under 128 MiB."
                  : "Choose a file under 4 GiB.",
              );
              setBusy(false);
              return;
            }
            const settings: Record<string, string | number> = {
              tool: selected,
            };
            for (const [k, v] of f)
              if (k !== "file" && v !== "")
                settings[k] = ["look", "blur"].includes(k)
                  ? String(v)
                  : Number(v);
            const payload = new FormData();
            payload.set("settings", JSON.stringify(settings));
            payload.set("file", f.get("file")!);
            try {
              await studioRequest(studioBase + "/tools", "POST", payload);
              await onQueued();
            } catch (e) {
              setError(
                e instanceof Error ? e.message : "Tool could not start.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Source file
            <input
              name="file"
              type="file"
              required
              accept={
                selected === "ae"
                  ? ".aep,.ffx"
                  : selected === "quality"
                    ? "video/*,image/png,image/jpeg"
                    : "video/*,audio/*"
              }
            />
          </label>
          {selected !== "ae" && (
            <div className="studio-form-grid">
              {number("start", "Range start (seconds)", 0, 0, 86400, 0.001)}
              <label>
                Range end (optional)
                <input
                  name="end"
                  type="number"
                  min={0.05}
                  max={86400}
                  step=".001"
                />
              </label>
            </div>
          )}
          {selected === "quality" && (
            <>
              <label>
                Output size
                <select name="size" defaultValue="1080">
                  {[720, 1080, 1440, 2160, 3840].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label>
                Look
                <select name="look">
                  <option value="clean">Clean</option>
                  <option value="crisp">Crisp</option>
                  <option value="vivid">Vivid</option>
                  <option value="natural">Natural</option>
                </select>
              </label>
            </>
          )}
          {selected === "slow" && (
            <label>
              Slow-motion factor
              <select name="factor" defaultValue="2">
                {[2, 4, 8].map((n) => (
                  <option key={n} value={n}>
                    {n}×
                  </option>
                ))}
              </select>
            </label>
          )}
          {selected === "blur" && (
            <label>
              Blur strength
              <select name="blur" defaultValue="medium">
                <option>low</option>
                <option>medium</option>
                <option>high</option>
              </select>
            </label>
          )}
          {selected === "audio" && (
            <div className="studio-form-grid">
              {number("speed", "Playback speed", 1, 0.5, 2, 0.05)}
              {number("bass", "Bass gain (dB)", 0, 0, 15, 0.5)}
              {number("reverb", "Reverb (%)", 0, 0, 100)}
              {number("fadeIn", "Fade in (seconds)", 0, 0, 20, 0.1)}
              {number("fadeOut", "Fade out (seconds)", 0, 0, 20, 0.1)}
            </div>
          )}
          {selected === "beats" && (
            <div className="studio-form-grid">
              {number("sensitivity", "Sensitivity", 60, 1, 100)}
              {number("fps", "Composition frame rate", 30, 1, 120, 0.01)}
              {number("offset", "Offset (ms)", 0, -2000, 2000)}
            </div>
          )}
          {selected === "ae" && (
            <>
              <label>
                Target AE version
                <select name="version" defaultValue="24">
                  <option value="23">2023</option>
                  <option value="24">2024</option>
                  <option value="25">2025</option>
                </select>
              </label>
              <p>
                Changes a supported binary version header on a copy. Effects,
                plugins and project features may remain incompatible with older
                Adobe versions.
              </p>
            </>
          )}
          {error && (
            <p role="alert" className="text-red-300">
              {error}
            </p>
          )}
          <StudioButton type="submit" busy={busy}>
            Queue local processing
          </StudioButton>
          <p>
            Deterministic processing with FFmpeg. No generative model fee and no
            automatic publishing.
          </p>
        </form>
        <details className="mt-8 border-t border-border pt-5">
          <summary className="cursor-pointer text-sm">
            After Effects expression helper
          </summary>
          <form
            className="studio-form mt-5"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const speed = Number(f.get("amount"));
              const frequency = Number(f.get("frequency") ?? 3);
              const type = f.get("preset");
              setExpression(
                type === "loop"
                  ? 'loopOut("cycle");'
                  : type === "spin"
                    ? `value + time * ${speed};`
                    : type === "pulse"
                      ? `value + Math.sin(time * ${frequency} * 2 * Math.PI) * ${speed};`
                      : `wiggle(${frequency}, ${speed});`,
              );
            }}
          >
            <label>
              Expression type
              <select
                name="preset"
                aria-label="Expression type"
                value={expressionPreset}
                onChange={(e) => setExpressionPreset(e.target.value)}
              >
                <option value="wiggle">Wiggle</option>
                <option value="loop">Loop keyframes</option>
                <option value="spin">Continuous rotation</option>
                <option value="pulse">Sine pulse</option>
              </select>
            </label>
            {["wiggle", "pulse"].includes(expressionPreset) &&
              number("frequency", "Frequency", 3, 0, 60, 0.1)}
            {expressionPreset !== "loop" &&
              number(
                "amount",
                expressionPreset === "spin" ? "Degrees per second" : "Amount",
                20,
                expressionPreset === "spin" ? -720 : 0,
                expressionPreset === "spin" ? 720 : 1000,
                0.1,
              )}
            <StudioButton type="submit" variant="outline">
              Prepare expression
            </StudioButton>
            {expression && (
              <label>
                Prepared expression
                <textarea readOnly value={expression} />
              </label>
            )}
            <p>
              Copy the prepared expression into After Effects. This application
              does not execute it.
            </p>
          </form>
        </details>
      </section>
    </div>
  );
}
