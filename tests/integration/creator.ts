import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { assertLocalTestEnvironment } from "./local-guard";
import { emptyCreatorProfile } from "../../src/lib/creator/contracts";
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
let checks = 0;
const check = (v: unknown, m: string) => {
  assert.ok(v, m);
  checks++;
};
const run = randomUUID().slice(0, 8);
const users: string[] = [];
for (const [i, db] of [owner, other, member].entries()) {
  const r = await db.auth.signUp({
    email: `creator-${run}-${i}@example.test`,
    password: `Synthetic-${randomUUID()}!`,
  });
  assert.ok(r.data.session, r.error?.message ?? "Fixture sign-in required");
  users.push(r.data.user!.id);
}
const created = await owner.rpc("create_typed_workspace", {
  workspace_name: `Synthetic creator ${run}`,
  kind: "creator",
});
assert.ifError(created.error);
const org = created.data as string;
const foreign = (
  await other.rpc("create_organization", {
    organization_name: `Foreign ${run}`,
  })
).data as string;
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
sql(
  `insert into public.organization_members(organization_id,user_id,role) values('${org}','${users[2]}','member');`,
);
check(
  (
    await owner
      .from("workspace_experiences")
      .select("kind")
      .eq("organization_id", org)
      .single()
  ).data?.kind === "creator",
  "Creator workspace is configured atomically",
);
const countBefore = (
  await owner
    .from("organization_members")
    .select("organization_id", { count: "exact" })
).count;
check(
  Boolean(
    (
      await owner.rpc("create_typed_workspace", {
        workspace_name: "No self-assigned admin",
        kind: "platform_admin",
      })
    ).error,
  ),
  "Administrator experience cannot be self-assigned",
);
check(
  (
    await owner
      .from("organization_members")
      .select("organization_id", { count: "exact" })
  ).count === countBefore,
  "Invalid type creates no orphan workspace/membership",
);
check(
  (
    await member
      .from("workspace_experiences")
      .select("kind")
      .eq("organization_id", org)
      .single()
  ).data?.kind === "creator",
  "Member can read non-sensitive workspace experience",
);
for (const db of [other, anon]) {
  const r = await db
    .from("workspace_experiences")
    .select("*")
    .eq("organization_id", org);
  check(
    Boolean(r.error) || r.data?.length === 0,
    "Workspace experience is tenant isolated",
  );
}
for (const db of [member, other, anon])
  check(
    Boolean(
      (
        await db.rpc("configure_workspace_experience", {
          org,
          kind: "agency",
          expected_revision: 1,
        })
      ).error,
    ),
    "Non-owner cannot change experiences",
  );
check(
  Boolean(
    (
      await owner
        .from("workspace_experiences")
        .update({ kind: "agency" })
        .eq("organization_id", org)
    ).error,
  ),
  "Direct updates cannot bypass workspace revision controls",
);
check(
  Boolean(
    (
      await owner.rpc("configure_workspace_experience", {
        org,
        kind: "agency",
        expected_revision: 0,
      })
    ).error,
  ),
  "Stale experience edit rejected",
);
const profile = {
  ...emptyCreatorProfile(),
  display_name: "N A R Y — clearly synthetic pilot",
  bio: "Synthetic fixture; no credits or paid outcomes asserted.",
  monthly_income_goal_cents: 100000,
};
const save = (
  document: unknown,
  expected_revision: number,
  db = owner,
  workspace = org,
) =>
  db.rpc("save_creator_profile", {
    org: workspace,
    document: document as Json,
    expected_revision,
  });
const r = await save(profile, 0);
assert.ifError(r.error);
check(
  (r.data as { revision: number }).revision === 1,
  "Owner can save private creator profile",
);
check(
  Boolean((await save(profile, 0)).error),
  "Repeated first save rejects stale revision instead of duplicating profile",
);
for (const db of [member, other, anon]) {
  check(
    Boolean((await save(profile, 1, db)).error),
    "Other/member/anonymous profile writes denied",
  );
  for (const table of ["creator_profiles", "creator_profile_history"]) {
    const read = await db.from(table).select("*").eq("organization_id", org);
    check(
      Boolean(read.error) || read.data?.length === 0,
      "Private creator data/history is isolated",
    );
  }
}
check(
  Boolean(
    (
      await owner
        .from("creator_profiles")
        .update({ document: profile as Json })
        .eq("organization_id", org)
    ).error,
  ),
  "Direct profile write denied",
);
for (const changes of [
  { visibility: "public" },
  { claims_status: "verified" },
  { monthly_income_goal_cents: -1 },
  { weekly_hours: 169 },
  { website: "javascript:alert(1)" },
  { portfolio_links: [null] },
  { bio: "x".repeat(2001) },
  { extra: "not allowed" },
  { milestone_status: "completed" },
])
  check(
    Boolean((await save({ ...profile, ...changes }, 1)).error),
    "Database rejects invalid, public or forged profile claims",
  );
const simultaneous = await Promise.all([
  save({ ...profile, bio: "First concurrent correction" }, 1),
  save({ ...profile, bio: "Second concurrent correction" }, 1),
]);
check(
  simultaneous.filter((x) => !x.error).length === 1,
  "Concurrent edits preserve one winning revision",
);
check(
  (
    await owner
      .from("creator_profiles")
      .select("revision")
      .eq("organization_id", org)
      .single()
  ).data?.revision === 2,
  "Concurrent save increments only once",
);
check(
  (
    await owner
      .from("creator_profile_history")
      .select("revision", { count: "exact" })
      .eq("organization_id", org)
  ).count === 2,
  "Private revision history has no failed-write entries",
);
check(
  Boolean(
    (
      await owner
        .from("creator_profile_history")
        .delete()
        .eq("organization_id", org)
    ).error,
  ),
  "Owner cannot erase history through Data API",
);
const crm = await owner.rpc("create_prospect", {
  payload: {
    organization_id: org,
    name: `Synthetic shared CRM ${run}`,
    industry: "Creative services",
    location: "NW PA",
  },
});
assert.ifError(crm.error);
const setting = await owner.rpc("configure_workspace_experience", {
  org,
  kind: "business",
  expected_revision: 1,
});
assert.ifError(setting.error);
check(
  (
    await owner
      .from("creator_profiles")
      .select("document")
      .eq("organization_id", org)
      .single()
  ).data?.document !== null,
  "Switching experiences preserves private profile data",
);
check(
  Boolean((await save(profile, 2)).error),
  "Profile editing is disabled outside Creator experience",
);
check(
  (await owner.from("leads").select("id").eq("organization_id", org)).data
    ?.length === 1,
  "Experience changes preserve the shared CRM",
);
check(
  (
    await owner
      .from("organization_members")
      .select("role")
      .eq("organization_id", org)
      .eq("user_id", users[0])
      .single()
  ).data?.role === "owner",
  "Experience change never elevates identity to platform administrator",
);
check(
  (
    await other
      .from("creator_profiles")
      .select("*")
      .eq("organization_id", foreign)
  ).data?.length === 0,
  "No pilot data or invented profiles are seeded",
);
const events = await member
  .from("audit_events")
  .select("*")
  .eq("organization_id", org)
  .eq("entity_type", "creator_profile");
assert.ifError(events.error);
check(
  !JSON.stringify(events.data).includes(profile.display_name) &&
    !JSON.stringify(events.data).includes("100000"),
  "Member activity log contains field names, not private creator goals",
);
console.log(
  `Creator foundation integration: ${checks} checks passed using synthetic loopback fixtures. No publishing, provider calls, communications or billing.`,
);
