import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseConfig } from "@/lib/supabase/config";
export function previewDB() {
  const { url } = supabaseConfig();
  const key = process.env.WEBSITE_STAGING_SECRET_KEY;
  if (
    process.env.WEBSITE_STAGE !== "preview" ||
    !url ||
    !key ||
    url !== process.env.WEBSITE_STAGING_SUPABASE_URL ||
    process.env.IRRELEVANT_DESKTOP === "true" ||
    (process.env.RENDER && process.env.IS_PULL_REQUEST !== "true")
  )
    return null;
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
export async function bodyOf(request: Request, limit: number) {
  if (
    request.headers.get("content-type")?.split(";")[0].trim() !==
      "application/json" ||
    Number(request.headers.get("content-length")) > limit
  )
    return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const parts: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        return null;
      }
      parts.push(value);
    }
    return JSON.parse(Buffer.concat(parts).toString()) as unknown;
  } catch {
    return null;
  }
}
