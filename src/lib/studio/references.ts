import { z } from "zod";
export type CreativeReference = {
  kind: "profile" | "taste" | "clip" | "telemetry" | "decisions" | "notes";
  name: string;
  ratio: "9:16" | "16:9" | "1:1" | null;
  summary: string;
};
export function inspectCreativeReference(input: unknown): CreativeReference {
  const doc = z.record(z.string(), z.unknown()).parse(input);
  if (
    doc.schema_version === 2 &&
    ["long", "short"].includes(String(doc.profile_id))
  ) {
    const p = z
      .object({
        profile_id: z.enum(["long", "short"]),
        canvas: z.object({
          aspect_ratio: z.enum(["9:16", "16:9", "1:1"]),
          fps: z.number().positive().max(240),
        }),
      })
      .parse(doc);
    return {
      kind: "profile",
      name: `${p.profile_id} creative profile`,
      ratio: p.canvas.aspect_ratio,
      summary: `${p.canvas.aspect_ratio} · reference ${p.canvas.fps} fps. Only aspect ratio can be applied as a new-clip default; pacing, palette and frame rate remain reference guidance.`,
    };
  }
  if (
    doc.telemetry &&
    doc.sheet_layout &&
    typeof doc.telemetry === "object" &&
    typeof doc.sheet_layout === "object"
  )
    return {
      kind: "telemetry",
      name: "Clip telemetry reference",
      ratio: null,
      summary:
        "Imported timing and contact-sheet measurements. These are reference claims, not independently verified media analysis.",
    };
  if (typeof doc.clip_id === "string")
    return {
      kind: doc.telemetry ? "telemetry" : "clip",
      name: String(doc.clip_id).slice(0, 120),
      ratio: null,
      summary:
        "Imported clip analysis. Original media paths and measurements are unverified reference data; no source video is imported.",
    };
  if (["long", "short"].includes(String(doc.format_profile)))
    return {
      kind: "taste",
      name: `${doc.format_profile} taste bundle`,
      ratio: null,
      summary:
        "Creator reference prompts and preferences. This import does not train model weights.",
    };
  if (doc.creator_baseline_accurate !== undefined)
    return {
      kind: "decisions",
      name: "Creative decisions",
      ratio: null,
      summary: "Owner-provided creative decisions; not independently verified.",
    };
  if (doc.version === 1 && Array.isArray(doc.notes))
    return {
      kind: "notes",
      name: "Future build notes",
      ratio: null,
      summary: "Reference notes only; no instructions or code are executed.",
    };
  throw Error(
    "Choose a CUT/Ronin profile, taste bundle, clip DNA, telemetry, decisions or future notes JSON file.",
  );
}
export function parseCreativeReference(raw: string) {
  if (new TextEncoder().encode(raw).length > 131072)
    throw Error("Choose a reference file smaller than 128 KB.");
  const doc: unknown = JSON.parse(raw);
  function depth(v: unknown, n: number): void {
    if (n > 20) throw Error("Reference nesting is too deep.");
    if (v && typeof v === "object")
      for (const value of Object.values(v)) depth(value, n + 1);
  }
  depth(doc, 0);
  return { document: doc, ...inspectCreativeReference(doc) };
}
export function parseCreativeLibrary(raw: string) {
  if (new TextEncoder().encode(raw).length > 262144)
    throw Error("Choose a creative library smaller than 256 KB.");
  const value: unknown = JSON.parse(raw);
  const bundle = z
    .object({
      format: z.literal("irrelevant-creative-library-v1"),
      references: z
        .array(
          z.object({
            filename: z.string().min(1).max(160),
            document: z.unknown(),
          }),
        )
        .min(1)
        .max(20),
    })
    .safeParse(value);
  if (bundle.success)
    return bundle.data.references.map((r) => ({
      filename: r.filename,
      ...parseCreativeReference(JSON.stringify(r.document)),
    }));
  return [{ filename: null, ...parseCreativeReference(raw) }];
}
