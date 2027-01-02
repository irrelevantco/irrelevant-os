import { createHash } from "node:crypto";
import { database, previewOnly } from "./database";
import { previewOrigin, previewWorkspace } from "./preview";

// Operator diagnostics must contain only static setting names, never their values.
export function missingSettings(env = process.env) {
  const names: string[] = [];
  if (env.WEBSITE_STAGE !== "preview") names.push("WEBSITE_STAGE");
  if (env.APP_URL !== previewOrigin) names.push("APP_URL");
  if (env.RENDER_EXTERNAL_URL && env.RENDER_EXTERNAL_URL !== previewOrigin)
    names.push("RENDER_EXTERNAL_URL");
  for (const key of [
    "SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_URL",
    "SUPABASE_PUBLISHABLE_KEY",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  ])
    if (env[key]) names.push(key);
  if (!env.NEON_DATABASE_URL) names.push("NEON_DATABASE_URL");
  if (!env.NEON_AUTH_BASE_URL) names.push("NEON_AUTH_BASE_URL");
  if ((env.NEON_AUTH_COOKIE_SECRET?.length ?? 0) < 32)
    names.push("NEON_AUTH_COOKIE_SECRET");
  return names;
}

export function configured(env = process.env) {
  return (
    previewWorkspace(env) &&
    previewOnly(env) &&
    missingSettings(env).length === 0
  );
}

// Pin the runner's complete set, including compat.sql. The unit test checks it against source.
export function matchesLedger(rows: { filename: string; digest: string }[]) {
  const entries = rows.map((r) => r.filename + " " + r.digest).sort();
  return (
    entries.length === 38 &&
    createHash("sha256").update(entries.join("\n")).digest("hex") ===
      "daf89d6d9af56624e6f35b0a4dd2a37c1b84d2240fb656f15d776c898bc36e81"
  );
}

export async function ready() {
  if (!configured()) return false;
  const rows = await database()<
    { filename: string; digest: string }[]
  >`select filename,digest from auth.preview_history`;
  return matchesLedger(rows);
}
