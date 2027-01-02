import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { spawnSync } from "node:child_process";
import { assertLocalTestEnvironment } from "./local-guard";
import {
  approvedPayloadHash,
  nextBusinessDay,
} from "../../src/lib/acquisition/approval";
import { messageBody, SENDER_EMAIL } from "../../src/lib/acquisition/contracts";
import { PILLARS } from "../../src/lib/reviews";
const { url, key } = assertLocalTestEnvironment();
const make = () =>
  createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
const owner = make(),
  other = make(),
  member = make(),
  anon = make();
const run = randomUUID().slice(0, 8);
let passed = 0;
function check(value: unknown, message: string) {
  assert.ok(value, message);
  passed++;
}
for (const [i, client] of [owner, other, member].entries()) {
  const r = await client.auth.signUp({
    email: `outreach-${run}-${i}@example.test`,
    password: `Test-${randomUUID()}!`,
  });
  assert.ok(r.data.session, r.error?.message ?? "Local test session required");
}
const org = (
  await owner.rpc("create_organization", {
    organization_name: `Exact Outreach ${run}`,
  })
).data!;
const foreign = (
  await other.rpc("create_organization", {
    organization_name: `Other Outreach ${run}`,
  })
).data!;
assert.ok(org);
assert.ok(foreign);
const uid = (await owner.auth.getUser()).data.user!.id,
  memberId = (await member.auth.getUser()).data.user!.id;
function sql(input: string, expectSuccess = true) {
  const r = spawnSync(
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
  if (expectSuccess) assert.equal(r.status, 0, r.stderr);
  else
    check(
      r.status !== 0,
      "Append-only trigger rejects mutation even with temporary elevated table grants",
    );
  return r.stdout.trim();
}
sql(
  `insert into public.organization_members(organization_id,user_id,role) values('${org}','${memberId}','member');`,
);
const settings = {
  paused: false,
  daily_job_limit: 100,
  explee_daily_credit_limit: 0,
  sender_name: "Synthetic Operator",
  sender_email: SENDER_EMAIL,
  postal_address: "123 Fictional Test St",
};
assert.equal(
  (await owner.rpc("configure_agents", { org, config: settings })).error,
  null,
);
assert.equal(
  (
    await owner.rpc("google_connection", {
      org,
      payload: {
        op: "save",
        key_id: "test",
        email: SENDER_EMAIL,
        sender_email: SENDER_EMAIL,
        scopes: ["https://www.googleapis.com/auth/gmail.send"],
        ciphertext: "synthetic-envelope-not-real-credentials",
        runtime: "web",
        last_verified_at: new Date().toISOString(),
        token_expires_at: new Date(Date.now() + 3600000).toISOString(),
      },
    })
  ).error,
  null,
);
assert.equal(
  (
    await owner.rpc("save_acquisition_settings", {
      org,
      payload: {
        enabled: false,
        categories: ["cleaning"],
        city: "Erie",
        state: "PA",
        sending_enabled: true,
      },
    })
  ).error,
  null,
);
async function prospect(label: string) {
  const email = `${label}-${run}@example.test`;
  const lead = (
    await owner.rpc("create_prospect", {
      payload: {
        organization_id: org,
        name: `Synthetic ${label} ${run}`,
        industry: "Cleaning",
        location: "Erie PA",
        email,
      },
    })
  ).data!;
  assert.ok(lead);
  const seeded = await owner
    .from("outreach_drafts")
    .select("email_draft,call_script")
    .eq("lead_id", lead)
    .single();
  assert.equal(seeded.error, null);
  assert.doesNotMatch(
    JSON.stringify(seeded.data),
    /\[your name\]|\[public business contact details\]/i,
  );
  const invalid = await owner.rpc("save_outreach_draft", {
    org,
    lead,
    email_body: "Hi [Company]",
    opening_script: "Synthetic draft only for this test.",
  });
  assert.match(invalid.error?.message ?? "", /placeholders/);

  const review = (
    await owner
      .from("growth_reviews")
      .select("revision")
      .eq("lead_id", lead)
      .single()
  ).data!;
  const points = PILLARS.map((pillar, i) => ({
    pillar,
    observation: i ? "" : "Synthetic source observation",
    recommendation: i ? "" : "Discuss real needs",
    source_url: i ? null : "https://example.test/evidence",
    verification_status: i ? "unverified" : "verified",
    confidence: i ? "unknown" : "high",
    last_researched_date: i ? null : "2026-12-13",
  }));
  assert.equal(
    (
      await owner.rpc("save_growth_review", {
        org,
        lead,
        expected_revision: review.revision,
        points,
        offer: "Discuss scope",
      })
    ).error,
    null,
  );
  assert.equal(
    (
      await owner.rpc("approve_growth_review", {
        org,
        lead,
        expected_revision: review.revision + 1,
      })
    ).error,
    null,
  );
  assert.equal(
    (
      await owner.rpc("save_outreach_draft", {
        org,
        lead,
        email_body:
          "Synthetic café — 🟢.\nExact saved whitespace.  \nNext line.",
        opening_script: "Synthetic operator call notes.",
      })
    ).error,
    null,
  );
  await owner
    .from("leads")
    .update({ status: "Ready for Outreach" })
    .eq("id", lead);
  return { lead, email };
}
async function approval(
  p: { lead: string; email: string },
  subject = "Synthetic one-to-one",
) {
  const draft = (
    await owner
      .from("outreach_drafts")
      .select("*")
      .eq("lead_id", p.lead)
      .single()
  ).data!;
  const body = messageBody(
    draft.email_draft,
    settings.sender_name,
    settings.postal_address,
  );
  const h = approvedPayloadHash({
    organization_id: org,
    lead_id: p.lead,
    sender_email: SENDER_EMAIL,
    to_email: p.email,
    subject,
    body,
  });
  const input = {
    lead_id: p.lead,
    request_key: randomUUID(),
    draft_updated_at: draft.updated_at,
    subject,
    recipient: p.email,
    expected_body: body,
    confirmed: true,
    sender_email: SENDER_EMAIL,
    approved_payload_hash: h,
    key_id: "test",
    runtime: "web",
  };
  const result = await owner.rpc("approve_email_delivery", {
    org,
    payload: input,
  });
  assert.equal(
    result.error,
    null,
    result.error?.message ?? "Exact approval required",
  );
  check(
    result.data.approved_payload_hash === h,
    "Postgres and JavaScript canonical Unicode payload hash agree",
  );
  return { ...result.data, key_id: "test", runtime: "web" };
}
const changed = await prospect("changed"),
  a = await approval(changed);
check(
  Boolean(
    (
      await owner.rpc("claim_email_delivery", {
        org,
        payload: { ...a, approved_payload_hash: "0".repeat(64) },
      })
    ).error,
  ),
  "Hash mismatch blocks claim",
);
await owner.rpc("save_outreach_draft", {
  org,
  lead: changed.lead,
  email_body: "Edited after approval",
  opening_script: "Synthetic changed script",
});
check(
  Boolean((await owner.rpc("claim_email_delivery", { org, payload: a })).error),
  "Draft edit invalidates approval",
);
const suppressed = await prospect("suppressed"),
  s = await approval(suppressed);
check(
  !(
    await owner.from("suppressions").insert({
      organization_id: org,
      to_email: suppressed.email,
      reason: "Synthetic opt-out",
    })
  ).error,
  "Owner inserts organization suppression",
);
check(
  Boolean((await owner.rpc("claim_email_delivery", { org, payload: s })).error),
  "Suppressed recipient blocks previously approved claim",
);
const sentLead = await prospect("success"),
  success = await approval(sentLead);
await other.from("suppressions").insert({
  organization_id: foreign,
  to_email: sentLead.email,
  reason: "Other tenant only",
});
const claimed = await owner.rpc("claim_email_delivery", {
  org,
  payload: success,
});
check(
  claimed.data?.status === "sending",
  "Another organization's suppression does not block authorized send",
);
check(
  (await owner.from("outreach_logs").select("*").eq("attempt_id", success.id))
    .data?.[0].status === "unknown_outcome",
  "Durable unknown start is committed before provider request",
);
check(
  (await owner.rpc("claim_email_delivery", { org, payload: success })).data ===
    null,
  "Concurrent/repeated claim cannot dispatch twice",
);
const finish = {
  ...success,
  status: "sent",
  message_id: "synthetic-gmail-id",
  thread_id: "synthetic-thread-id",
};
check(
  !(await owner.rpc("finish_email_delivery", { org, payload: finish })).error,
  "Confirmed provider response finalizes atomically",
);
const updated = (
  await owner
    .from("leads")
    .select("status,next_follow_up,follow_up_date")
    .eq("id", sentLead.lead)
    .single()
).data!;
check(
  updated.status === "Outreach Sent",
  "Confirmed send advances the additive pipeline stage",
);
check(
  updated.follow_up_date === nextBusinessDay(new Date()) &&
    updated.next_follow_up === updated.follow_up_date,
  "Follow-up alias and original task date agree on next New York business day",
);
check(
  !(await owner.rpc("finish_email_delivery", { org, payload: finish })).error,
  "Repeated completion is idempotent",
);
const logs = (
  await owner.from("outreach_logs").select("*").eq("attempt_id", success.id)
).data!;
check(
  logs.length === 2 &&
    logs.some(
      (x) =>
        x.status === "sent" &&
        x.provider_message_id === "synthetic-gmail-id" &&
        x.thread_id === "synthetic-thread-id" &&
        x.approved_by === uid &&
        x.approved_payload_hash === success.approved_payload_hash,
    ),
  "Append-only start/outcome records preserve actor, hash and Gmail IDs",
);
const unknownLead = await prospect("timeout"),
  unknown = await approval(unknownLead);
await owner.rpc("claim_email_delivery", { org, payload: unknown });
await owner.rpc("finish_email_delivery", {
  org,
  payload: { ...unknown, status: "unknown_outcome" },
});
check(
  (await owner.rpc("claim_email_delivery", { org, payload: unknown })).data ===
    null,
  "Unknown result is never re-claimed",
);
const ud = (
  await owner
    .from("leads")
    .select("status,follow_up_date")
    .eq("id", unknownLead.lead)
    .single()
).data!;
check(
  ud.status === "Ready for Outreach" && ud.follow_up_date === null,
  "Unknown outcome does not invent a successful send or follow-up",
);
const fresh = {
  ...unknown,
  lead_id: unknownLead.lead,
  request_key: randomUUID(),
  subject: "Try a different subject",
  recipient: unknownLead.email,
  expected_body: "New copy",
  confirmed: true,
  sender_email: SENDER_EMAIL,
};
check(
  Boolean(
    (await owner.rpc("approve_email_delivery", { org, payload: fresh })).error,
  ),
  "New request/content cannot bypass an unresolved recipient outcome",
);
const pipeline = (await owner.rpc("pipeline_page", { org })).data;
check(
  pipeline.groups.some(
    (g: { status: string; count: number }) =>
      g.status === "Outreach Sent" && g.count === 1,
  ),
  "Pipeline renders the new confirmed-send stage",
);
for (const client of [other, member, anon]) {
  check(
    (
      (
        await client
          .from("outreach_logs")
          .select("*")
          .eq("organization_id", org)
      ).data ?? []
    ).length === 0,
    "Foreign/member/anonymous cannot read dispatch logs",
  );
  check(
    (
      (await client.from("suppressions").select("*").eq("organization_id", org))
        .data ?? []
    ).length === 0,
    "Foreign/member/anonymous cannot read suppressions",
  );
  check(
    Boolean(
      (await client.rpc("claim_email_delivery", { org, payload: success }))
        .error,
    ),
    "Unauthorized caller cannot claim an approved send",
  );
}
check(
  Boolean(
    (
      await owner
        .from("outreach_logs")
        .update({ status: "failed" })
        .eq("attempt_id", success.id)
    ).error,
  ),
  "Client cannot update append-only logs",
);
check(
  Boolean(
    (await owner.from("outreach_logs").delete().eq("attempt_id", success.id))
      .error,
  ),
  "Client cannot delete append-only logs",
);
sql(
  `update public.outreach_logs set status='failed' where attempt_id='${success.id}';`,
  false,
);
for (const date of [
  "2026-12-11T23:00:00Z",
  "2026-12-12T20:00:00Z",
  "2026-12-13T20:00:00Z",
  "2027-03-13T04:30:00Z",
  "2026-11-01T05:30:00Z",
]) {
  check(
    sql(
      `select private.next_outreach_business_day('${date}'::timestamptz);`,
    ) === nextBusinessDay(new Date(date)),
    "SQL/JS date behavior matches across weekend/DST",
  );
}
check(
  Boolean(
    (
      await owner.rpc("engine_control", {
        org,
        payload: { op: "approve_campaign" },
      })
    ).error,
  ),
  "Database rejects legacy campaign approval",
);
console.log(
  `${passed} exact-outreach / suppression / append-only / follow-up / RLS checks passed; no Google calls.`,
);
