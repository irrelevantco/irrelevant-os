import { createHash } from "node:crypto";
import { database, previewOnly } from "./database";
import { previewOrigin, previewWorkspace } from "./preview";

export function configured(env = process.env) {
  return (
    previewWorkspace(env) &&
    previewOnly(env) &&
    env.APP_URL === previewOrigin &&
    (!env.RENDER_EXTERNAL_URL || env.RENDER_EXTERNAL_URL === previewOrigin) &&
    !env.SUPABASE_PUBLISHABLE_KEY &&
    !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
    !!env.WEBSITE_TEST_RECIPIENT &&
    !!env.NEON_DATABASE_URL &&
    !!env.NEON_AUTH_BASE_URL &&
    (env.NEON_AUTH_COOKIE_SECRET?.length ?? 0) >= 32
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
