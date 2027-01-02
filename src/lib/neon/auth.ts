import { createNeonAuth } from "@neon/auth/next/server";
import { previewOnly } from "./database";
export function neonAuth() {
  const baseUrl = process.env.NEON_AUTH_BASE_URL,
    secret = process.env.NEON_AUTH_COOKIE_SECRET;
  if (
    !previewOnly() ||
    !baseUrl ||
    !secret ||
    !/^https:\/\/[a-z0-9.-]+\.neon\.tech\//.test(baseUrl)
  )
    throw Error("Invalid preview configuration");
  return createNeonAuth({
    baseUrl,
    cookies: { secret, sessionDataTtl: 1 },
    logLevel: "silent",
  });
}
