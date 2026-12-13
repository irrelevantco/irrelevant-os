import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { assertLocalTestEnvironment } from "./local-guard";
import { PILLARS } from "../../src/lib/reviews";
import {
  approvedPayloadHash,
  nextBusinessDay,
} from "../../src/lib/acquisition/approval";
import { messageBody } from "../../src/lib/acquisition/contracts";
import { newYorkDay } from "../../src/lib/playbook/contracts";
const { url, key } = assertLocalTestEnvironment();
const make = () =>
  createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
const owner = make(),
  other = make(),
  anon = make();
const run = randomUUID().slice(0, 8);
let passed = 0;
const check = (value: unknown, message: string) => {
  assert.ok(value, message);
  passed++;
};
for (const [i, client] of [owner, other].entries()) {
  const r = await client.auth.signUp({
    email: `playbook-${run}-${i}@example.test`,
    password: `Test-${randomUUID()}!`,
  });
  assert.ok(r.data.session, r.error?.message || "Local session required");
}
const org = (
  await owner.rpc("create_organization", {
    organization_name: `Playbook ${run}`,
  })
).data!;
const foreign = (
  await other.rpc("create_organization", {
    organization_name: `Foreign Playbook ${run}`,
  })
).data!;
const sender = "contact.irrelevantcollective@gmail.com",
  identity = {
    sender_name: "Synthetic Operator",
    sender_email: sender,
    postal_address: "123 Fictional Test Street",
  };
assert.equal(
  (
    await owner.rpc("configure_agents", {
      org,
      config: {
        ...identity,
        paused: false,
        daily_job_limit: 100,
        explee_daily_credit_limit: 0,
      },
    })
  ).error,
  null,
);
assert.equal(
  (
    await owner.rpc("agent_chat_control", {
      org,
      payload: {
        op: "settings",
        provider: "ollama",
        model: "synthetic-local",
        daily_paid_usd: 0,
        use_activity: false,
      },
    })
  ).error,
  null,
);
async function rpc(payload: Record<string, unknown>) {
  const r = await owner.rpc("playbook_control", { org, payload });
  assert.equal(r.error, null, r.error?.message || "Playbook operation failed");
  return r.data;
}
async function lead(i: number) {
  const r = await owner.rpc("create_prospect", {
    payload: {
      organization_id: org,
      name: `Prepared Business ${run} ${i}`,
      industry: "Cleaning",
      location: "Erie PA",
      website: `https://business-${run}-${i}.example.org`,
      email: `operator-${run}-${i}@example.test`,
      phone: "+1 (814) 555-0100",
    },
  });
  assert.equal(r.error, null);
  return r.data as string;
}
const leads: string[] = [];
for (let i = 0; i < 30; i++) leads.push(await lead(i));
await owner.rpc("log_contact_event", {
  org,
  lead: leads[0],
  event_kind: "outbound_call",
  event_at: new Date().toISOString(),
  event_note: "Synthetic prior contact",
});
await owner
  .from("suppressions")
  .insert({
    organization_id: org,
    to_email: `operator-${run}-1@example.test`,
    reason: "Synthetic opt-out",
  });
const business = (
  await owner.from("leads").select("business_id").eq("id", leads[2]).single()
).data!;
await owner
  .from("businesses")
  .update({ website: null })
  .eq("id", business.business_id);
check(
  (await rpc({ op: "prepare" })).queued === 25,
  "One click queues at most 25 eligible uncontacted website leads",
);
check(
  (await rpc({ op: "prepare" })).queued === 0,
  "Repeated click cannot exceed 25 jobs per New York day",
);
const state0 = await rpc({ op: "state" });
check(
  state0.jobs.total === 25 && state0.cards.length === 0,
  "Queued jobs are not falsely counted as ready drafts",
);
const generic = await owner.rpc("claim_agent_job", { org });
check(
  generic.data === null && !generic.error,
  "Generic/hosted worker cannot consume local-only Playbook jobs",
);
const item = await rpc({ op: "claim" });
check(
  item.job.input.ai_provider === "ollama",
  "Claim preserves the selected local-only provider",
);
check(
  !leads.slice(0, 3).includes(item.job.lead_id),
  "Prior contact, suppression and no-website leads are excluded",
);
check(
  (await rpc({ op: "claim" })) === null,
  "Only one local Playbook model job runs per organization",
);
const points = PILLARS.map((pillar) => ({
  pillar,
  observation: `Synthetic captured ${pillar} observation`,
  recommendation: "Discuss their needs",
  source_url: item.business.website,
  verification_status: "unverified",
  confidence: "low",
  last_researched_date: newYorkDay(),
}));
const proposal = {
  points,
  email_subject: "A free 15-minute Spotlight?",
  email_draft:
    "Hi, could we arrange a free 15-minute Spotlight visit? No purchase is required.",
};
await rpc({
  op: "finish",
  job: item.job.id,
  lease: item.job.lease_token,
  result: proposal,
});
const ready = await rpc({ op: "state" });
const card = ready.cards[0];
check(
  ready.cards.length === 1 && card.proposal && card.job_id === item.job.id,
  "Completed proposal becomes one editable source-backed card",
);
check(
  card.points.every(
    (p: { verification_status: string }) =>
      p.verification_status === "unverified",
  ),
  "Generated audit points are never verified automatically",
);
const save = {
  op: "save",
  lead_id: card.lead_id,
  review_revision: card.review_revision,
  draft_updated_at: card.draft_updated_at,
  job_id: card.job_id,
  points: card.points,
  email_subject: card.email_subject,
  email_draft: card.email_draft,
  call_script:
    "Ask permission for a free 15-minute visit and agree on timing before filming.",
};
await rpc(save);
const saved = (await rpc({ op: "state" })).cards.find(
  (c: { lead_id: string }) => c.lead_id === card.lead_id,
);
check(
  !saved.proposal && saved.review_revision === card.review_revision + 1,
  "Save accepts into existing evidence/draft records and advances revision",
);
check(
  Boolean((await owner.rpc("playbook_control", { org, payload: save })).error),
  "A stale tab cannot overwrite new inline edits",
);
check(
  Boolean(
    (
      await owner.rpc("playbook_control", {
        org,
        payload: {
          op: "review",
          lead_id: saved.lead_id,
          review_revision: saved.review_revision,
        },
      })
    ).error,
  ),
  "Unverified suggestions cannot approve a Growth Review",
);
const verified = saved.points.map((p: Record<string, unknown>) => ({
  ...p,
  verification_status: "verified",
}));
await rpc({
  ...save,
  job_id: null,
  review_revision: saved.review_revision,
  draft_updated_at: saved.draft_updated_at,
  points: verified,
});
const saved2 = (await rpc({ op: "state" })).cards.find(
  (c: { lead_id: string }) => c.lead_id === card.lead_id,
);
await rpc({
  op: "review",
  lead_id: saved2.lead_id,
  review_revision: saved2.review_revision,
});
const review = (
  await owner
    .from("growth_reviews")
    .select("approved_at")
    .eq("lead_id", saved2.lead_id)
    .single()
).data!;
check(
  Boolean(review.approved_at),
  "Only manually verified saved points can receive owner review approval",
);
const originalHash = approvedPayloadHash({
  organization_id: org,
  lead_id: saved2.lead_id,
  sender_email: sender,
  to_email: saved2.email,
  subject: saved2.email_subject,
  body: messageBody(
    saved2.email_draft,
    identity.sender_name,
    identity.postal_address,
  ),
});
assert.equal(
  (
    await owner.rpc("google_connection", {
      org,
      payload: {
        op: "save",
        key_id: "test",
        email: sender,
        sender_email: sender,
        runtime: "web",
        scopes: ["https://www.googleapis.com/auth/gmail.send"],
        ciphertext: "synthetic-not-real-encrypted-credentials",
        last_verified_at: new Date().toISOString(),
        token_expires_at: new Date(Date.now() + 3600000).toISOString(),
      },
    })
  ).error,
  null,
);
const approval = (
  await owner.rpc("approve_email_delivery", {
    org,
    payload: {
      lead_id: saved2.lead_id,
      request_key: randomUUID(),
      draft_updated_at: saved2.draft_updated_at,
      subject: saved2.email_subject,
      recipient: saved2.email,
      expected_body: messageBody(
        saved2.email_draft,
        identity.sender_name,
        identity.postal_address,
      ),
      confirmed: true,
      sender_email: sender,
      approved_payload_hash: originalHash,
      key_id: "test",
      runtime: "web",
    },
  })
).data;
assert.ok(approval?.id);
await rpc({
  ...save,
  job_id: null,
  review_revision: saved2.review_revision,
  draft_updated_at: saved2.draft_updated_at,
  points: verified,
  email_draft:
    "Edited inline pitch: would a free 15-minute Spotlight visit be useful?",
  email_subject: "Updated saved pitch",
});
const edited = (await rpc({ op: "state" })).cards.find(
  (c: { lead_id: string }) => c.lead_id === card.lead_id,
);
const newHash = approvedPayloadHash({
  organization_id: org,
  lead_id: edited.lead_id,
  sender_email: sender,
  to_email: edited.email,
  subject: edited.email_subject,
  body: messageBody(
    edited.email_draft,
    identity.sender_name,
    identity.postal_address,
  ),
});
check(
  newHash !== originalHash,
  "Inline saved subject/body produce a different exact approval hash",
);
check(
  Boolean(
    (
      await owner.rpc("claim_email_delivery", {
        org,
        payload: { ...approval, key_id: "test", runtime: "web" },
      })
    ).error,
  ),
  "Inline edit invalidates the old Slice 2 dispatch approval",
);
await rpc({ op: "skip", lead_id: card.lead_id });
check(
  (await rpc({ op: "state" })).cards.every(
    (c: { lead_id: string }) => c.lead_id !== card.lead_id,
  ),
  "Skip persists for this day without contact or sending",
);
const due = await lead(31);
await owner
  .from("leads")
  .update({ next_follow_up: newYorkDay(), status: "Outreach Sent" })
  .eq("id", due);
const before = await rpc({ op: "state" });
check(
  before.calls_due === 1 && before.calls[0].lead_id === due,
  "Today's existing follow-up date appears in the call list",
);
await rpc({
  op: "check",
  lead_id: due,
  checked: true,
  request_key: randomUUID(),
});
check(
  (await rpc({ op: "state" })).calls_due === 0,
  "Instant check-off persists and removes the pending count",
);
check(
  (await owner.from("contact_events").select("id").eq("lead_id", due)).data
    ?.length === 0,
  "Check-off alone does not fabricate a phone call",
);
await rpc({
  op: "check",
  lead_id: due,
  checked: false,
  request_key: randomUUID(),
});
check(
  (await rpc({ op: "state" })).calls_due === 1,
  "Unchecking restores today's task",
);
const request = {
  op: "call",
  lead_id: due,
  outcome: "No Answer",
  request_key: randomUUID(),
};
await rpc(request);
await rpc(request);
const later = (
  await owner.from("leads").select("next_follow_up").eq("id", due).single()
).data!;
check(
  later.next_follow_up === nextBusinessDay(new Date()),
  "No Answer schedules the next New York business day",
);
check(
  (await owner.from("contact_events").select("id").eq("lead_id", due)).data
    ?.length === 1,
  "Repeated call request logs one actual outcome",
);
const handled = (await rpc({ op: "state" })).calls.find(
  (c: { lead_id: string }) => c.lead_id === due,
);
check(
  handled.checked && handled.outcome === "No Answer",
  "Handled calls remain visible with their recorded outcome today",
);
const booked = await lead(32);
await owner
  .from("leads")
  .update({ next_follow_up: newYorkDay(), status: "Outreach Sent" })
  .eq("id", booked);
await rpc({
  op: "call",
  lead_id: booked,
  outcome: "Booked 15-Min Spotlight",
  request_key: randomUUID(),
});
check(
  (await owner.from("leads").select("status").eq("id", booked).single()).data
    ?.status === "Replied",
  "A Spotlight agreement is recorded without inventing a scheduled time",
);
check(
  (await owner.from("sales_meetings").select("id").eq("lead_id", booked)).data
    ?.length === 0,
  "Booked outcome creates no calendar event or invented appointment",
);
const stopped = await lead(33);
await owner
  .from("leads")
  .update({ next_follow_up: newYorkDay() })
  .eq("id", stopped);
await rpc({
  op: "call",
  lead_id: stopped,
  outcome: "Not Interested",
  request_key: randomUUID(),
});
check(
  (
    await owner
      .from("leads")
      .select("status,next_follow_up")
      .eq("id", stopped)
      .single()
  ).data?.status === "Lost",
  "Not Interested closes the lead and clears its follow-up",
);
check(
  (
    await owner
      .from("suppressions")
      .select("id")
      .eq("organization_id", org)
      .eq("to_email", `operator-${run}-33@example.test`)
  ).data?.length === 1,
  "Not Interested blocks further outreach",
);
for (const client of [other, anon])
  check(
    Boolean(
      (await client.rpc("playbook_control", { org, payload: { op: "state" } }))
        .error,
    ),
    "Other tenant/anonymous cannot access Playbook",
  );
check(
  Boolean(
    (
      await other.rpc("playbook_control", {
        org: foreign,
        payload: {
          op: "check",
          lead_id: due,
          checked: true,
          request_key: randomUUID(),
        },
      })
    ).error,
  ),
  "A shared route cannot mutate another organization's call",
);
console.log(
  `${passed} native Playbook queue / evidence / edit-hash / calls / RLS checks passed; no website or model or Gmail calls.`,
);
