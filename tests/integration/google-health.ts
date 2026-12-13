import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { assertLocalTestEnvironment } from "./local-guard";
import {
  googleHealth,
  googleMetadataSchema,
} from "../../src/lib/acquisition/google-health";
import { GOOGLE_SCOPES } from "../../src/lib/acquisition/google-http";
const { url, key } = assertLocalTestEnvironment();
const make = () =>
  createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
const [owner, other, member, anon] = [make(), make(), make(), make()];
const run = randomUUID().slice(0, 8);
let passed = 0;
function check(value: unknown, message: string) {
  assert.ok(value, message);
  passed++;
}
for (const [i, client] of [owner, other, member].entries()) {
  const signed = await client.auth.signUp({
    email: `google-health-${run}-${i}@example.test`,
    password: `Test-${randomUUID()}!`,
  });
  assert.ok(
    signed.data.session,
    signed.error?.message ?? "Expected a local test session",
  );
}
const org = (
  await owner.rpc("create_organization", {
    organization_name: `Google Health ${run}`,
  })
).data!;
assert.ok(org);
const ownerId = (await owner.auth.getUser()).data.user!.id;
const otherId = (await other.auth.getUser()).data.user!.id;
const memberId = (await member.auth.getUser()).data.user!.id;
function sql(input: string) {
  const result = spawnSync(
    "docker",
    [
      "compose",
      "--env-file",
      "work/stack.env",
      "-f",
      "compose.phase1.yml",
      "exec",
      "-T",
      "db",
      "psql",
      "-U",
      "postgres",
      "-At",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    { input, encoding: "utf8" },
  );
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}
sql(
  `insert into public.organization_members(organization_id,user_id,role) values('${org}','${otherId}','owner'),('${org}','${memberId}','member');`,
);
const email = "contact.irrelevantcollective@gmail.com";
const scope = "https://www.googleapis.com/auth/gmail.send";
const expires = new Date(Date.now() + 3600000).toISOString();
const payload = {
  op: "save",
  key_id: "synthetic-web",
  email,
  sender_email: email,
  ciphertext: "synthetic-encrypted-fixture-not-a-token",
  scopes: GOOGLE_SCOPES,
  runtime: "web",
  token_expires_at: expires,
  last_verified_at: new Date().toISOString(),
};
check(
  !(await owner.rpc("google_connection", { org, payload })).error,
  "Owner persists runtime-specific health",
);
const stored = await owner.rpc("google_connection", {
  org,
  payload: { op: "status", key_id: payload.key_id },
});
check(!stored.error, "Owner reads health");
const metadata = googleMetadataSchema.parse(stored.data);
check(
  Boolean(
    (
      await owner.rpc("google_connection", {
        org,
        payload: { ...payload, runtime: "desktop" },
      })
    ).error,
  ),
  "Reused runtime key cannot overwrite a web connection",
);
check(
  metadata.sender_email === email &&
    Date.parse(metadata.token_expires_at!) === Date.parse(expires),
  "Verified sender and expiry persist",
);
check(
  metadata.scopes.includes(scope) &&
    metadata.last_verified_at &&
    metadata.runtime === "web",
  "Scopes, verification and runtime persist",
);
check(
  !JSON.stringify(stored.data).match(/ciphertext|access_token|refresh_token/),
  "Status projection contains no token fields",
);
check(
  googleHealth(metadata, null, "web", true).state === "missing_sender_identity",
  "A connected mailbox does not invent sender identity",
);
check(
  googleHealth(
    metadata,
    {
      sender_name: "Synthetic",
      sender_email: email,
      postal_address: "123 Test St",
    },
    "web",
    true,
  ).state === "connected",
  "Complete matching identity becomes connected",
);
for (const client of [anon, member]) {
  check(
    Boolean(
      (
        await client.rpc("google_connection", {
          org,
          payload: { op: "status", key_id: payload.key_id },
        })
      ).error,
    ),
    "Anonymous/member denied metadata",
  );
  check(
    Boolean((await client.rpc("google_connection", { org, payload })).error),
    "Anonymous/member denied writes",
  );
}
check(
  (
    await other.rpc("google_connection", {
      org,
      payload: { op: "status", key_id: payload.key_id },
    })
  ).data === null,
  "Another owner cannot read this operator's connection",
);
const foreign = (
  await other.rpc("create_organization", {
    organization_name: `Foreign Google ${run}`,
  })
).data!;
check(
  Boolean(
    (
      await owner.rpc("google_connection", {
        org: foreign,
        payload: { op: "status", key_id: payload.key_id },
      })
    ).error,
  ),
  "Other tenant denied",
);
check(
  !(
    await owner.rpc("google_connection", {
      org,
      payload: { ...payload, key_id: "synthetic-desktop", runtime: "desktop" },
    })
  ).error,
  "Separate desktop credential saved",
);
check(
  (
    await owner.rpc("google_connection", {
      org,
      payload: { op: "status", key_id: payload.key_id },
    })
  ).data?.runtime === "web",
  "Desktop does not overwrite web metadata",
);
check(
  Boolean(
    (
      await owner.rpc("google_connection", {
        org,
        payload: { ...payload, expected_ciphertext: "stale" },
      })
    ).error,
  ),
  "Stale refresh cannot overwrite connection",
);
check(
  !(
    await owner.rpc("google_connection", {
      org,
      payload: {
        op: "invalidate",
        key_id: payload.key_id,
        expected_ciphertext: payload.ciphertext,
      },
    })
  ).error,
  "Rejected token health invalidated with matching revision",
);
const invalid = googleMetadataSchema.parse(
  (
    await owner.rpc("google_connection", {
      org,
      payload: { op: "status", key_id: payload.key_id },
    })
  ).data,
);
check(
  googleHealth(
    invalid,
    {
      sender_name: "Synthetic",
      sender_email: email,
      postal_address: "123 Test St",
    },
    "web",
    true,
  ).state === "token_expired",
  "Revoked token no longer appears connected",
);
check(
  !(
    await owner.rpc("google_connection", {
      org,
      payload: { op: "delete", key_id: payload.key_id },
    })
  ).error,
  "Disconnect succeeds",
);
check(
  Boolean(
    (
      await owner.rpc("google_connection", {
        org,
        payload: { ...payload, expected_ciphertext: payload.ciphertext },
      })
    ).error,
  ),
  "A late refresh cannot recreate a disconnected credential",
);
// Exercise the RLS policy under a temporary SELECT grant; rolled back immediately.
// Production privileges remain RPC-only. No data or grant escapes this transaction.
const rls =
  sql(`begin; grant usage on schema private to authenticated; grant select on private.google_connections to authenticated;
set local role authenticated; set local request.jwt.claim.sub='${ownerId}';
select count(*) from private.google_connections where organization_id='${org}';
set local request.jwt.claim.sub='${otherId}';
select count(*) from private.google_connections where organization_id='${org}'; rollback;`);
check(
  /\n1\n[\s\S]*\n0\n/.test("\n" + rls),
  "RLS restricts the same-organization credential to its owning operator",
);
console.log(
  `${passed} Google health / runtime / owner-isolation checks passed; synthetic local credentials only.`,
);
