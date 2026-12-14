import { z } from "zod";
export const providerKinds = [
  "ollama",
  "local_openai",
  "openai",
  "anthropic",
  "openrouter",
  "custom",
  "gemini",
] as const;
export const providerKind = z.enum(providerKinds);
export const PRESETS: Record<string, string> = {
  ollama: "http://127.0.0.1:11434",
  local_openai: "http://127.0.0.1:1234/v1",
  openai: "https://api.openai.com/v1",
  anthropic: "https://api.anthropic.com/v1",
  openrouter: "https://openrouter.ai/api/v1",
  gemini: "https://generativelanguage.googleapis.com/v1beta/openai",
};
export const connectionInput = z.object({
  expected_revision: z.number().int().positive().nullable().default(null),
  provider_kind: providerKind,
  base_url: z.string().max(500),
  model_id: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[\w./:@-]+$/),
  api_key: z.string().max(4096).optional(),
  usage_enabled: z.boolean().default(false),
});
export function providerURL(kind: z.infer<typeof providerKind>, value: string) {
  if (kind !== "custom" && kind !== "local_openai") return PRESETS[kind];
  const u = new URL(value);
  if (u.username || u.password || u.search || u.hash)
    throw Error("Use a base URL without credentials or query parameters.");
  if (kind === "local_openai") {
    if (
      u.protocol !== "http:" ||
      u.hostname !== "127.0.0.1" ||
      !u.port ||
      Number(u.port) < 1024 ||
      !["/v1", "/v1/"].includes(u.pathname)
    )
      throw Error("Use http://127.0.0.1:<port>/v1 for the local server.");
  } else if (u.protocol !== "https:" || (u.port && u.port !== "443"))
    throw Error("Cloud endpoints require HTTPS on port 443.");
  return u.toString().replace(/\/$/, "");
}
export function workerOnline(
  last: string | null,
  revoked: string | null,
  now = Date.now(),
) {
  return (
    !revoked &&
    !!last &&
    now - Date.parse(last) < 60000 &&
    Date.parse(last) <= now + 5000
  );
}
