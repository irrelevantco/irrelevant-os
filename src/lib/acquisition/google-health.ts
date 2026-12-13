import { z } from "zod";
import type { GoogleRuntime } from "./google-runtime";
import { GOOGLE_SCOPES } from "./google-http";
export const googleMetadataSchema = z.object({
  sender_email: z.email().nullable(),
  scopes: z.array(z.string()),
  token_expires_at: z.string().nullable(),
  last_verified_at: z.string().nullable(),
  runtime: z.enum(["web", "desktop"]).nullable(),
});
export type GoogleMetadata = z.infer<typeof googleMetadataSchema>;
export type GoogleStatus = {
  state:
    "disconnected" | "missing_sender_identity" | "token_expired" | "connected";
  runtime: GoogleRuntime;
  configured: boolean;
  sender_email: string | null;
  scopes: string[];
  token_expires_at: string | null;
  last_verified_at: string | null;
};
export function googleHealth(
  metadata: GoogleMetadata | null,
  identity: {
    sender_name: string;
    sender_email: string;
    postal_address: string;
  } | null,
  runtime: GoogleRuntime,
  configured: boolean,
  now = Date.now(),
): GoogleStatus {
  const active =
    configured &&
    metadata &&
    (!metadata.runtime || metadata.runtime === runtime)
      ? metadata
      : null;
  let state: GoogleStatus["state"] = "disconnected";
  if (active) {
    if (
      !active.sender_email ||
      !identity?.sender_name.trim() ||
      !identity.postal_address.trim() ||
      identity.sender_email.trim().toLowerCase() !==
        active.sender_email.toLowerCase()
    )
      state = "missing_sender_identity";
    else if (
      !active.last_verified_at ||
      !Number.isFinite(Date.parse(active.last_verified_at)) ||
      !active.token_expires_at ||
      !(Date.parse(active.token_expires_at) > now) ||
      !GOOGLE_SCOPES.filter((scope) => scope.startsWith("https:")).every(
        (scope) => active.scopes.includes(scope),
      )
    )
      state = "token_expired";
    else state = "connected";
  }
  return {
    state,
    runtime,
    configured,
    sender_email: active?.sender_email ?? null,
    scopes: active?.scopes ?? [],
    token_expires_at: active?.token_expires_at ?? null,
    last_verified_at: active?.last_verified_at ?? null,
  };
}
