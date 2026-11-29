import { z } from "zod";
export const clipSchema = z.object({
  id: z.string(),
  title: z.string(),
  start: z.number(),
  end: z.number(),
  ratio: z.enum(["9:16", "16:9", "1:1"]),
  framing: z.enum(["crop", "fit"]),
  captions: z.boolean(),
  approval: z.enum(["pending", "approved", "rejected"]),
  score: z.number().nullable().optional(),
  reason: z.string().optional(),
});
export const cueSchema = z.object({
  start: z.number(),
  end: z.number(),
  text: z.string(),
});
export const projectSchema = z.object({
  id: z.string(),
  name: z.string(),
  client: z.string().default(""),
  artist: z.string().default(""),
  campaign: z.string().default(""),
  contentType: z.string().default("Video"),
  source: z.string().nullable().default(null),
  metadata: z
    .object({ duration: z.number(), audio: z.boolean(), video: z.boolean() })
    .nullable()
    .default(null),
  proxy: z.boolean().default(false),
  transcribed: z.boolean().default(false),
  updated: z.string().default(""),
  clips: z.array(clipSchema).default([]),
  cues: z.array(cueSchema).default([]),
  clipCount: z.number().optional(),
  style: z
    .object({
      color: z.string(),
      size: z.number(),
      position: z.enum(["top", "bottom"]),
    })
    .default({ color: "#FFFFFF", size: 52, position: "bottom" }),
});
export const jobSchema = z.object({
  id: z.string(),
  project: z.string(),
  type: z.string(),
  status: z.string(),
  stage: z.string(),
  progress: z.number().nullable().optional(),
  error: z.string().optional(),
  note: z.string().optional(),
  exports: z
    .array(
      z.object({
        title: z.string().optional(),
        name: z.string().optional(),
        video: z.string().optional(),
        srt: z.string().optional(),
      }),
    )
    .default([]),
});
export type StudioProject = z.infer<typeof projectSchema>;
export type StudioClip = z.infer<typeof clipSchema>;
export type StudioJob = z.infer<typeof jobSchema>;
export const studioBase = "/api/studio/engine/api";
export const projectPath = (id: string) => `${studioBase}/projects/${id}`;
export async function studioRequest(
  route: string,
  method = "GET",
  data?: unknown,
  signal?: AbortSignal,
) {
  const headers: Record<string, string> = { "X-Cut-Request": "studio" };
  let body: BodyInit | undefined;
  if (data instanceof FormData) body = data;
  else if (data !== undefined) {
    body = JSON.stringify(data);
    headers["Content-Type"] = "application/json";
  }
  const response = await fetch(route, {
    method,
    headers,
    body,
    signal,
    cache: "no-store",
  });
  if (response.redirected && new URL(response.url).pathname === "/login") {
    throw Error("Sign in again to continue.");
  }
  const result = await response.json().catch(() => ({
    detail: "Connection interrupted. Reload the workspace and try again.",
  }));
  if (!response.ok) {
    const detail = result.detail ?? result.error;
    throw Error(
      typeof detail === "string"
        ? detail
        : "Check the selected file and settings, then try again.",
    );
  }
  return result;
}
export function timeLabel(seconds: number) {
  const n = Math.max(0, seconds);
  return `${Math.floor(n / 60)}:${Math.floor(n % 60)
    .toString()
    .padStart(2, "0")}`;
}
