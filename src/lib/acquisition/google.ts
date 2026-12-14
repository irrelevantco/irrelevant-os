import { createHash } from "node:crypto";
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "../supabase/database.types";
import { seal, unseal, secretKey } from "./crypto";
import {
  GOOGLE_SCOPES,
  googleJson,
  tokenSchema,
  verifyGoogleAccount,
  GoogleRequestError,
} from "./google-http";
import { z } from "zod";
import { THREAD_READ_SCOPE } from "../engine/contracts";
import { googleRuntime } from "./google-runtime";
import { googleHealth, googleMetadataSchema } from "./google-health";
export { googleRedirectUri as redirectUri } from "./google-runtime";
export function credentialKeyId() {
  return createHash("sha256").update(secretKey()).digest("hex").slice(0, 16);
}
export type Db = SupabaseClient<Database>;
export type Tokens = {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  scopes: string[];
};
const connectionSchema = z.object({
  ciphertext: z.string(),
  email: z.string(),
  scopes: z.array(z.string()),
  sender_email: z.email().nullable().optional(),
  last_verified_at: z.string().nullable().optional(),
  runtime: z.enum(["web", "desktop"]).nullable().optional(),
});
export function googleConfigured() {
  try {
    secretKey();
    return Boolean(
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
    );
  } catch {
    return false;
  }
}
export async function connection(db: Db, org: string) {
  if (!googleConfigured()) return null;
  const r = await db.rpc("google_connection", {
    org,
    payload: { key_id: credentialKeyId() },
  });
  if (r.error) throw Error("Could not load the owner Google connection.");
  const saved = r.data ? connectionSchema.parse(r.data) : null;
  return saved?.runtime && saved.runtime !== googleRuntime() ? null : saved;
}
export async function googleStatus(db: Db, org: string) {
  const runtime = googleRuntime(),
    configured = googleConfigured();
  if (!configured) return withScopes(googleHealth(null, null, runtime, false));
  const [saved, identity] = await Promise.all([
    db.rpc("google_connection", {
      org,
      payload: { op: "status", key_id: credentialKeyId() },
    }),
    db
      .from("agent_settings")
      .select("sender_name,sender_email,postal_address")
      .eq("organization_id", org)
      .maybeSingle(),
  ]);
  if (saved.error || identity.error)
    throw Error(
      "Could not load Google connection health. Check the database update.",
    );
  return withScopes(
    googleHealth(
      saved.data ? googleMetadataSchema.parse(saved.data) : null,
      identity.data,
      runtime,
      configured,
    ),
  );
}
export async function storeTokens(
  db: Db,
  org: string,
  user: string,
  tokens: Tokens,
  identity: { sender_email: string | null; last_verified_at: string | null },
  expectedCiphertext?: string,
) {
  const r = await db.rpc("google_connection", {
    org,
    payload: {
      op: "save",
      key_id: credentialKeyId(),
      email: "contact.irrelevantcollective@gmail.com",
      ciphertext: seal(tokens, `${org}:${user}:${credentialKeyId()}`),
      scopes: tokens.scopes,
      ...identity,
      token_expires_at: new Date(tokens.expires_at).toISOString(),
      runtime: googleRuntime(),
      ...(expectedCiphertext
        ? { expected_ciphertext: expectedCiphertext }
        : {}),
    },
  });
  if (r.error) throw Error("Could not save encrypted Google credentials.");
}
export async function exchangeGoogle(
  code: string,
  verifier: string,
  redirect: string,
) {
  return tokenSchema.parse(
    await googleJson("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        code_verifier: verifier,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: redirect,
        grant_type: "authorization_code",
      }).toString(),
    }),
  );
}
export async function accessToken(db: Db, org: string, user: string) {
  const c = await connection(db, org);
  if (!c) throw Error("Connect the company Google account first.");
  let tokens = unseal<Tokens>(
    c.ciphertext,
    `${org}:${user}:${credentialKeyId()}`,
  );
  if (tokens.expires_at > Date.now() + 60000) return tokens.access_token;
  const next = tokenSchema
    .extend({ scope: z.string().max(4000).optional() })
    .parse(
      await googleJson("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: process.env.GOOGLE_CLIENT_ID!,
          client_secret: process.env.GOOGLE_CLIENT_SECRET!,
          refresh_token: tokens.refresh_token,
          grant_type: "refresh_token",
        }).toString(),
      }),
    );
  tokens = {
    access_token: next.access_token,
    refresh_token: next.refresh_token ?? tokens.refresh_token,
    expires_at: Date.now() + next.expires_in * 1000,
    scopes: next.scope ? next.scope.split(" ") : tokens.scopes,
  };
  await storeTokens(
    db,
    org,
    user,
    tokens,
    {
      sender_email: c.sender_email ?? null,
      last_verified_at: c.last_verified_at ?? null,
    },
    c.ciphertext,
  );
  return tokens.access_token;
}
export async function finishConnection(
  db: Db,
  org: string,
  user: string,
  code: string,
  verifier: string,
  redirect: string,
  mailbox = false,
) {
  const next = await exchangeGoogle(code, verifier, redirect);
  const senderEmail = await verifyGoogleAccount(next.access_token);
  const scopes = next.scope.split(" ");
  if (
    ![
      ...GOOGLE_SCOPES,
      ...(mailbox
        ? [THREAD_READ_SCOPE, "https://www.googleapis.com/auth/calendar.events"]
        : []),
    ]
      .filter((s) => s.startsWith("https:"))
      .every((s) => scopes.includes(s))
  )
    throw Error(
      "The requested sending and Calendar permissions were not all granted.",
    );
  const old = await connection(db, org);
  const refresh =
    next.refresh_token ??
    (old
      ? unseal<Tokens>(old.ciphertext, `${org}:${user}:${credentialKeyId()}`)
          .refresh_token
      : undefined);
  if (!refresh)
    throw Error(
      "Google did not provide offline access. Reconnect and grant consent.",
    );
  await storeTokens(
    db,
    org,
    user,
    {
      access_token: next.access_token,
      refresh_token: refresh,
      expires_at: Date.now() + next.expires_in * 1000,
      scopes,
    },
    { sender_email: senderEmail, last_verified_at: new Date().toISOString() },
  );
}
/** Explicit read-only provider check; refreshing credentials does not send mail. */
export async function verifyConnection(db: Db, org: string, user: string) {
  let current = await connection(db, org);
  try {
    const token = await accessToken(db, org, user);
    current = await connection(db, org);
    if (
      !current ||
      unseal<Tokens>(current.ciphertext, `${org}:${user}:${credentialKeyId()}`)
        .access_token !== token
    )
      throw Error("Google connection changed. Verify again.");
    const email = await verifyGoogleAccount(token);
    const tokens = unseal<Tokens>(
      current.ciphertext,
      `${org}:${user}:${credentialKeyId()}`,
    );
    await storeTokens(
      db,
      org,
      user,
      tokens,
      {
        sender_email: email,
        last_verified_at: new Date().toISOString(),
      },
      current.ciphertext,
    );
    return googleStatus(db, org);
  } catch (error) {
    // A rejected token must not keep showing as connected until its old expiry.
    // CAS prevents a late failed verification from invalidating a new connection.
    if (
      current &&
      error instanceof GoogleRequestError &&
      [400, 401, 403].includes(error.status)
    ) {
      const saved = await db.rpc("google_connection", {
        org,
        payload: {
          op: "invalidate",
          key_id: credentialKeyId(),
          expected_ciphertext: current.ciphertext,
        },
      });
      if (saved.error)
        throw Error(
          "Google connection changed. Reload before verifying again.",
        );
    }
    throw error;
  }
}
export async function rpc(
  db: Db,
  name:
    | "acquisition_state"
    | "save_acquisition_settings"
    | "enqueue_hourly_discovery"
    | "discovery_seen_sources"
    | "save_agreed_meeting"
    | "cancel_sales_meeting"
    | "approve_email_delivery"
    | "claim_email_delivery"
    | "finish_email_delivery"
    | "calendar_meeting",
  org: string,
  payload: Json = {},
) {
  const r = await db.rpc(name, { org, payload });
  if (r.error) throw Error(r.error.message.slice(0, 300));
  return r.data;
}
function withScopes(s: ReturnType<typeof googleHealth>) {
  return {
    ...s,
    has_reply_scope: s.scopes.includes(THREAD_READ_SCOPE),
    has_calendar_scope: s.scopes.includes(
      "https://www.googleapis.com/auth/calendar.events",
    ),
  };
}
