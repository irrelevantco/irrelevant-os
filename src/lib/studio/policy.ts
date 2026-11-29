import { z } from "zod";
export const STUDIO_UPLOAD_LIMIT = 4 * 1024 ** 3 + 65536;
export function localStudioEnabled(
  host: string,
  env: Record<string, string | undefined> = process.env,
) {
  return (
    (env.IRRELEVANT_DESKTOP === "true" || env.IR_STUDIO_LOCAL === "true") &&
    ["127.0.0.1", "localhost", "[::1]"].includes(host)
  );
}
const id = "[a-f0-9]{32}";
const paths: [string, RegExp][] = [
  ["GET", /^api\/(session|projects|jobs)$/],
  ["POST", /^api\/(projects|tools)$/],
  ["GET", new RegExp(`^api/(projects|jobs)/${id}$`)],
  [
    "POST",
    new RegExp(`^api/projects/${id}/(source|analyze|clips|captions|render)$`),
  ],
  [
    "PUT",
    new RegExp(`^api/projects/${id}/(clips/${id}|cues/[0-9]{1,7}|style)$`),
  ],
  [
    "GET",
    new RegExp(
      `^api/projects/${id}/(media/proxy\\.mp4|captions/(srt|vtt|ass|txt|json))$`,
    ),
  ],
  ["POST", new RegExp(`^api/jobs/${id}/(cancel|retry)$`)],
  ["GET", new RegExp(`^api/jobs/${id}/files/[a-zA-Z0-9_.-]{1,180}$`)],
];
export function studioPath(method: string, segments: string[]) {
  const path = z
    .array(z.string().regex(/^[a-zA-Z0-9_.-]+$/))
    .min(2)
    .max(6)
    .parse(segments)
    .join("/");
  if (
    segments.some((s) => s === ".." || s === ".") ||
    !paths.some(([m, p]) => m === method && p.test(path))
  )
    throw Error("Unsupported Studio request.");
  return path;
}
export function studioQuery(query: URLSearchParams) {
  const permitted = new Set(["project", "track", "download", "rev"]);
  for (const [k, v] of query)
    if (!permitted.has(k) || v.length > 100)
      throw Error("Unsupported Studio query.");
  if (query.has("project"))
    z.string()
      .regex(/^[a-f0-9]{32}$/)
      .parse(query.get("project"));
  for (const key of ["track", "download"])
    if (query.has(key)) z.enum(["true", "false"]).parse(query.get(key));
  return query.toString();
}

// Next's internal URL may use its bind address; use the actual HTTP Host for origin checks.
export function studioRequestURL(request: Request) {
  const internal = new URL(request.url);
  const host = request.headers.get("host") ?? internal.host;
  if (!/^[a-zA-Z0-9.:[\]-]+$/.test(host)) throw Error("Invalid Studio host.");
  return new URL(
    internal.protocol + "//" + host + internal.pathname + internal.search,
  );
}
const hexID = z.string().regex(/^[a-f0-9]{32}$/);
const clip = z
  .object({
    title: z.string().min(1).max(120),
    start: z.number().nonnegative().finite(),
    end: z.number().positive().finite(),
    ratio: z.enum(["9:16", "16:9", "1:1"]).default("9:16"),
    framing: z.enum(["crop", "fit"]).default("crop"),
    captions: z.boolean().default(true),
    approval: z.enum(["pending", "approved", "rejected"]).default("pending"),
  })
  .refine((c) => c.end > c.start, "Clip end must follow its start.");
export function studioJSON(method: string, route: string, input: unknown) {
  if (method === "POST" && route === "api/projects")
    return z
      .object({
        name: z.string().min(1).max(100),
        client: z.string().max(100).default(""),
        artist: z.string().max(100).default(""),
        campaign: z.string().max(100).default(""),
        contentType: z.string().max(55).default("Video"),
      })
      .parse(input);
  if (route.endsWith("/analyze"))
    return z
      .object({ count: z.number().int().min(1).max(50).default(5) })
      .parse(input);
  if (/\/clips(?:\/[a-f0-9]{32})?$/.test(route)) return clip.parse(input);
  if (/\/cues\/[0-9]+$/.test(route))
    return z.object({ text: z.string().min(1).max(1200) }).parse(input);
  if (route.endsWith("/style"))
    return z
      .object({
        color: z.string().regex(/^#[a-fA-F0-9]{6}$/),
        size: z.number().int().min(28).max(84),
        position: z.enum(["top", "bottom"]),
      })
      .parse(input);
  if (route.endsWith("/render"))
    return z.object({ clips: z.array(hexID).min(1).max(100) }).parse(input);
  throw Error("Unsupported Studio payload.");
}
