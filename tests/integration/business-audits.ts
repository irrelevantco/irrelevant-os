import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { assertLocalTestEnvironment } from "./local-guard";
import {
  emptyAudit,
  auditScore,
  type PainDocument,
} from "../../src/lib/business-audits/contracts";
import type { Json } from "../../src/lib/supabase/database.types";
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
let checks = 0;
const check = (value: unknown, label: string) => {
  assert.ok(value, label);
  checks++;
};
const sql = (input: string) => {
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
      "-v",
      "ON_ERROR_STOP=1",
      "-At",
      "-U",
      "postgres",
      "-d",
      "postgres",
    ],
    { input, encoding: "utf8" },
  );
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim();
};
const users: string[] = [];
for (const [i, db] of [owner, other, member].entries()) {
  const r = await db.auth.signUp({
    email: `business-audit-${run}-${i}@example.test`,
    password: `Synthetic-only-${randomUUID()}!`,
  });
  assert.ok(
    r.data.user && r.data.session,
    r.error?.message ?? "Expected local fixture",
  );
  users.push(r.data.user.id);
}
const org = (
  await owner.rpc("create_organization", {
    organization_name: `Audit test ${run}`,
  })
).data as string;
const foreign = (
  await other.rpc("create_organization", {
    organization_name: `Other audit ${run}`,
  })
).data as string;
sql(
  `insert into public.organization_members(organization_id,user_id,role) values('${org}','${users[2]}','member');`,
);
const createLead = async (
  db = owner,
  organization = org,
  name = "Synthetic business",
) => {
  const r = await db.rpc("create_prospect", {
    payload: {
      organization_id: organization,
      name: `${name} ${randomUUID()}`,
      industry: "Synthetic services",
      location: "NW Pennsylvania",
    },
  });
  assert.ok(r.data, r.error?.message ?? "Expected local fixture");
  return r.data as string;
};
const lead = await createLead(),
  lead2 = await createLead(),
  foreignLead = await createLead(other, foreign);
const command = (payload: unknown, db = owner, organization = org) =>
  db.rpc("business_audit_command", {
    org: organization,
    payload: payload as Json,
  });
const summary = async () => {
  const r = await owner.rpc("business_insight_summary", { org });
  assert.ifError(r.error);
  return r.data as {
    audits: number;
    approved: number;
    pain_points: number;
    authorized_businesses: number;
    demand: { businesses: number; reports: number }[];
  };
};
const draft = emptyAudit();
let r = await command({ op: "create_audit", lead_id: lead, document: draft });
assert.ifError(r.error);
const id = (r.data as { id: string }).id;
check(
  (await command({ op: "create_audit", lead_id: lead, document: draft }))
    .data && (await summary()).audits === 1,
  "Audit creation is idempotent per lead",
);
check(
  Boolean(
    (
      await command({
        op: "create_audit",
        lead_id: foreignLead,
        document: draft,
      })
    ).error,
  ),
  "Cross-tenant lead rejected",
);
check(
  Boolean(
    (
      await command(
        { op: "create_audit", lead_id: lead, document: draft },
        other,
      )
    ).error,
  ),
  "Other tenant cannot write owner's audit",
);
check(
  Boolean(
    (
      await command(
        { op: "create_audit", lead_id: lead2, document: draft },
        member,
      )
    ).error,
  ),
  "Ordinary member cannot write sensitive research",
);
check(
  Boolean(
    (
      await command(
        { op: "create_audit", lead_id: lead2, document: draft },
        anon,
      )
    ).error,
  ),
  "Anonymous command denied",
);
for (const db of [other, member, anon]) {
  const read = await db.from("business_audits").select("*").eq("id", id);
  check(
    Boolean(read.error) || read.data?.length === 0,
    "Other/member/anonymous readers cannot see internal audits",
  );
}
check(
  Boolean(
    (
      await owner
        .from("business_audits")
        .update({ document: draft as unknown as Json })
        .eq("id", id)
    ).error,
  ),
  "Direct writes cannot bypass revision/approval rules",
);
check(
  Boolean(
    (
      await command({
        op: "approve_audit",
        id,
        expected_revision: 1,
        reviewed: true,
      })
    ).error,
  ),
  "Unsupported draft cannot be approved",
);
const doc = emptyAudit();
doc.summary =
  "Interview-backed operational assessment; potential improvements require a scoped engagement.";
doc.interview_notes = "INTERNAL_ONLY_DO_NOT_EXPORT";
Object.assign(doc.sections[0], {
  observation: "The owner reports inquiries are reviewed weekly.",
  recommendation:
    "Review inquiries each business day and record response times.",
  source_type: "owner_interview",
  evidence_note:
    "Owner interview, recorded with permission, about the present inquiry workflow.",
  researched_on: "2026-11-27",
  verification: "verified",
  confidence: "high",
  rating: 2,
  priority: "high",
  impact_kind: "potential_revenue",
  impact_low_cents: 10000,
  impact_high_cents: 20000,
  assumptions:
    "Illustrative range based on owner-reported inquiry frequency; no revenue is guaranteed.",
});
r = await command({
  op: "save_audit",
  id,
  expected_revision: 1,
  document: doc,
});
assert.ifError(r.error);
check(
  (r.data as { revision: number }).revision === 2,
  "Saved audit increments revision",
);
check(
  auditScore(doc).score === null,
  "Partial evidence does not fabricate a complete health score",
);
check(
  Boolean(
    (
      await command({
        op: "save_audit",
        id,
        expected_revision: 1,
        document: doc,
      })
    ).error,
  ),
  "Stale audit edit rejected",
);
const forged = structuredClone(doc);
forged.sections[1].verification = "verified";
check(
  Boolean(
    (
      await command({
        op: "save_audit",
        id,
        expected_revision: 2,
        document: forged,
      })
    ).error,
  ),
  "Database rejects forged verification without evidence",
);
const bad = structuredClone(doc);
bad.sections[0].assumptions = "";
check(
  Boolean(
    (
      await command({
        op: "save_audit",
        id,
        expected_revision: 2,
        document: bad,
      })
    ).error,
  ),
  "Database rejects unsupported economic estimates",
);
check(
  Boolean(
    (
      await command({
        op: "save_audit",
        id,
        expected_revision: 2,
        document: { ...doc, unexpected: "bad" },
      })
    ).error,
  ),
  "Unknown document keys rejected",
);
check(
  Boolean(
    (
      await command({
        op: "save_audit",
        id,
        expected_revision: 2,
        document: {
          ...doc,
          sections: doc.sections.map((s, i) =>
            i ? s : { ...s, hidden_payload: "not an audit field" },
          ),
        },
      })
    ).error,
  ),
  "Nested unknown finding keys rejected by the database",
);
check(
  Boolean(
    (
      await command({
        op: "approve_audit",
        id,
        expected_revision: 2,
        reviewed: false,
      })
    ).error,
  ),
  "Explicit manual approval required",
);
r = await command({
  op: "approve_audit",
  id,
  expected_revision: 2,
  reviewed: true,
});
assert.ifError(r.error);
const approved = r.data as {
  approved_revision: number;
  approved_snapshot: Json;
};
check(approved.approved_revision === 2, "Approval bound to saved revision");
check(
  !JSON.stringify(approved.approved_snapshot).includes("INTERNAL_ONLY"),
  "Private interview notes excluded from approved snapshot",
);
check((await summary()).approved === 1, "Real approved metric updates");
const p: PainDocument = {
  problem: "Business reports missed customer inquiries on busy days.",
  theme: "missed_inquiries",
  category: "Revenue",
  region: "NW PA",
  business_size: "Owner-reported small team",
  frequency: "weekly",
  current_solution: "Voicemail",
  monthly_spend_cents: null,
  willingness_to_pay_cents: null,
  impact_low_cents: null,
  impact_high_cents: null,
  assumptions: "",
  requested_features: "Inquiry reminders",
  sales_outcome: "follow_up",
  implementation_outcome: "not_started",
  reported_on: "2026-11-27",
  evidence_note:
    "Owner reported the problem during the documented conversation.",
  reported_by_business: true,
  aggregate_authorized: false,
};
check(
  Boolean(
    (
      await command({
        op: "save_pain_point",
        lead_id: lead,
        audit_id: id,
        document: { ...p, reported_by_business: false },
      })
    ).error,
  ),
  "Hypothesis cannot become reported demand",
);
r = await command({
  op: "save_pain_point",
  lead_id: lead,
  audit_id: id,
  document: p,
});
assert.ifError(r.error);
const painId = (r.data as { id: string }).id;
check(
  (await summary()).authorized_businesses === 0,
  "No aggregation without authorization",
);
check(
  Boolean(
    (
      await command({
        op: "save_pain_point",
        lead_id: lead2,
        audit_id: id,
        document: p,
      })
    ).error,
  ),
  "Audit/lead association must agree",
);
check(
  Boolean(
    (
      await command({
        op: "save_pain_point",
        lead_id: foreignLead,
        document: p,
      })
    ).error,
  ),
  "Foreign lead cannot enter demand data",
);
r = await command({
  op: "save_pain_point",
  id: painId,
  expected_revision: 1,
  lead_id: lead,
  audit_id: id,
  document: { ...p, aggregate_authorized: true },
});
assert.ifError(r.error);
check(
  (r.data as { revision: number }).revision === 2,
  "Manual pain-point corrections are revisioned",
);
check(
  Boolean(
    (
      await command({
        op: "save_pain_point",
        id: painId,
        expected_revision: 1,
        lead_id: lead,
        document: p,
      })
    ).error,
  ),
  "Stale pain-point update rejected",
);
for (const args of [
  { lead_id: lead, document: { ...p, aggregate_authorized: true } },
  { lead_id: lead2, document: p },
])
  assert.ifError((await command({ op: "save_pain_point", ...args })).error);
const totals = await summary();
check(totals.pain_points === 3, "All real interaction records counted");
check(
  totals.authorized_businesses === 1,
  "Duplicate reports count as one business",
);
check(
  totals.demand[0].businesses === 1 && totals.demand[0].reports === 2,
  "Demand separates businesses from report count",
);
for (const db of [other, member, anon]) {
  const read = await db.from("business_pain_points").select("*");
  check(
    Boolean(read.error) || read.data?.length === 0,
    "Sensitive pain points isolated from other tenant/member/anonymous",
  );
}
check(
  Boolean((await other.rpc("business_insight_summary", { org })).error),
  "Summary cannot leak another tenant's demand",
);
check(
  Boolean((await member.rpc("business_insight_summary", { org })).error),
  "Member cannot read sensitive demand summary",
);
check(
  Boolean(
    (
      await owner
        .from("business_pain_points")
        .update({ document: p as unknown as Json })
        .eq("id", painId)
    ).error,
  ),
  "Direct pain-point writes cannot bypass history and authorization",
);
for (const db of [other, member, anon]) {
  const read = await db
    .from("business_insight_history")
    .select("*")
    .eq("organization_id", org);
  check(
    Boolean(read.error) || read.data?.length === 0,
    "Private revision history is isolated from outsiders, members and anonymous readers",
  );
}
const hist = await owner
  .from("business_insight_history")
  .select("*")
  .eq("organization_id", org)
  .eq("entity_id", id);
assert.ifError(hist.error);
check(hist.data?.length === 3, "Create/save/approval history is append-only");
check(
  hist.data.every((h) => h.actor_id === users[0]),
  "History records actual authenticated actor",
);
check(
  Boolean(
    (await owner.from("business_insight_history").delete().eq("entity_id", id))
      .error,
  ),
  "Owner cannot rewrite history through Data API",
);
r = await command({
  op: "save_audit",
  id,
  expected_revision: 2,
  document: { ...doc, summary: "Changed scope requires renewed review." },
});
assert.ifError(r.error);
check(
  (r.data as { approved_at: null; approved_snapshot: null; revision: number })
    .approved_snapshot === null,
  "Editing invalidates approved report snapshot",
);
check(
  (await summary()).approved === 0,
  "Approval metric reflects invalidation",
);
console.log(
  `Business audit integration: ${checks} checks passed in the disposable loopback database. No external communications or billing calls.`,
);
