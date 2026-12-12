import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { assertLocalTestEnvironment } from "./local-guard";
import type { Database } from "../../src/lib/supabase/database.types";
const { url, key } = assertLocalTestEnvironment();
const make = () =>
  createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
const owner = make(),
  other = make(),
  member = make(),
  anon = make();
const run = randomUUID().slice(0, 8);
let checks = 0;
const check = (v: unknown, m: string) => {
  assert.ok(v, m);
  checks++;
};
const users: string[] = [];
for (const [i, db] of [owner, other, member].entries()) {
  const r = await db.auth.signUp({
    email: `studio-${run}-${i}@example.test`,
    password: `Synthetic-${randomUUID()}!`,
  });
  assert.ok(
    r.data.session,
    r.error?.message ?? "Synthetic fixture requires a local session",
  );
  users.push(r.data.user!.id);
}
const org = (
  await owner.rpc("create_organization", {
    organization_name: `Synthetic Studio ${run}`,
  })
).data as string;
const foreign = (
  await other.rpc("create_organization", {
    organization_name: `Synthetic foreign ${run}`,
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

const tables = [
  "workspace_blueprints",
  "production_orders",
  "staffing_applicants",
  "staffing_clients",
  "service_jobs",
  "studio_references",
] as const;
const identity = { website: "", socials: [], reviewed: false };
const inputs = {
  workspace_blueprints: {
    organization_id: org,
    preset: "manufacturing",
    industry: "manufacturing",
    goals: ["production"],
    team_size: "2-10",
    tips: true,
    navigation: { items: [], groups: [] },
    identity,
  },
  production_orders: {
    organization_id: org,
    name: "Synthetic order",
    quantity: 5,
    due_on: "2026-12-20",
  },
  staffing_applicants: { organization_id: org, name: "Synthetic applicant" },
  staffing_clients: { organization_id: org, name: "Synthetic client" },
  service_jobs: {
    organization_id: org,
    name: "Synthetic service",
    due_on: "2026-12-20",
  },
  studio_references: {
    organization_id: org,
    name: "Synthetic reference",
    kind: "profile",
    source_filename: "profile.json",
    sha256: "a".repeat(64),
    document: { schema_version: 2 },
    ratio: "16:9",
  },
};
for (const table of tables) {
  const r = await owner
    .from(table)
    .insert(inputs[table] as never)
    .select("*")
    .single();
  check(!r.error, `${table} owner insert: ${r.error?.message}`);
  for (const db of [other, member, anon]) {
    const read = await db.from(table).select("*").eq("organization_id", org);
    check(!read.data?.length, `${table} private read`);
    const write = await db.from(table).insert(inputs[table] as never);
    check(!!write.error, `${table} rejects foreign/member/anonymous insert`);
  }
}
check(
  !!(
    await owner
      .from("workspace_blueprints")
      .update({ tips: false, revision: 3 })
      .eq("organization_id", org)
  ).error,
  "Revision jumps rejected",
);
check(
  !(
    await owner
      .from("workspace_blueprints")
      .update({ tips: false, revision: 2 })
      .eq("organization_id", org)
      .eq("revision", 1)
  ).error,
  "Next revision accepted",
);
check(
  !!(
    await owner
      .from("studio_references")
      .update({ name: "Mutate original" } as never)
      .eq("organization_id", org)
  ).error,
  "Reference provenance append-only",
);
const fixture = (
  await owner
    .from("studio_references")
    .select("id")
    .eq("organization_id", org)
    .single()
).data!;
check(
  !!(
    await other
      .from("studio_preferences")
      .insert({ organization_id: foreign, creative_reference_id: fixture.id })
  ).error,
  "Cross-company profile reference rejected",
);
// Admission is a global policy: run serially against local fixtures and restore in finally.
const verificationKey = "8b".repeat(32);
try {
  sql(
    `insert into private.platform_operators(user_id) values('${users[0]}');update private.company_admission_config set enabled=true,verification_key='${verificationKey}' where singleton;`,
  );
  const r = await owner.rpc("company_admission", {
    payload: {
      op: "register",
      domain: `site-${run}.example.com`,
      email: (await other.auth.getUser()).data.user!.email!,
      name: `Synthetic admitted ${run}`,
    },
  });
  check(!r.error, "Assigned operator registers a company");
  check(
    !!(
      await other.rpc("company_admission", {
        payload: {
          op: "register",
          domain: "forged.example.com",
          email: "forged@example.test",
          name: "Forged",
        },
      })
    ).error,
    "Company cannot become an operator",
  );
  check(
    !!(await anon.rpc("company_admission", { payload: { op: "state" } })).error,
    "Anonymous admission state denied",
  );
  check(
    !!(
      await other.rpc("create_organization", {
        organization_name: "Unverified bypass",
      })
    ).error,
    "Unverified create_organization bypass denied",
  );
  check(
    !!(
      await other.rpc("create_typed_workspace", {
        workspace_name: "Unverified typed bypass",
        kind: "creator",
      })
    ).error,
    "Typed creation bypass denied",
  );
  check(
    !(await other.from("organizations").select("id").eq("id", foreign)).data
      ?.length,
    "Legacy unlicensed workspace denied when admission enabled",
  );
  const state = (
    await other.rpc("company_admission", { payload: { op: "state" } })
  ).data as { sites: { id: string }[] };
  check(state.sites.length === 1, "Company sees only its approved sites");
  const site = state.sites[0].id;
  const challenge = (
    await other.rpc("company_admission", {
      payload: { op: "challenge", id: site },
    })
  ).data as { challenge: string };
  check(challenge.challenge.length === 64, "Account-bound challenge created");
  check(
    !!(
      await owner.rpc("company_admission", {
        payload: { op: "challenge", id: site },
      })
    ).error,
    "Other account cannot use company's challenge",
  );
  const exp = Math.floor(Date.now() / 1000) + 300;
  const { createHmac } = await import("node:crypto");
  const signature = (userId: string, expires: number) =>
    createHmac("sha256", Buffer.from(verificationKey, "hex"))
      .update(`${site}|${challenge.challenge}|${userId}|${expires}`)
      .digest("hex");
  for (const proof of [
    { expires: exp, signature: "0".repeat(64) },
    { expires: exp, signature: signature(users[0], exp) },
    { expires: exp - 1000, signature: signature(users[1], exp - 1000) },
  ])
    check(
      !!(
        await other.rpc("company_admission", {
          payload: { op: "finish", id: site, ...proof },
        })
      ).error,
      "Forged, cross-account or expired attestation rejected",
    );
  const finish = await other.rpc("company_admission", {
    payload: {
      op: "finish",
      id: site,
      expires: exp,
      signature: signature(users[1], exp),
    },
  });
  check(!finish.error, `Verified admission: ${finish.error?.message}`);
  const admitted = (finish.data as { organization_id: string }).organization_id;
  check(
    !!(
      await other.from("organizations").select("id").eq("id", admitted).single()
    ).data,
    "Verified company reads its workspace",
  );
  check(
    !!(
      await owner.from("organizations").select("id").eq("id", admitted).single()
    ).data,
    "Assigned operator has support membership",
  );
  check(
    !(await member.from("organizations").select("id").eq("id", admitted)).data
      ?.length,
    "Unrelated member cannot read admitted company",
  );
  const retry = await other.rpc("company_admission", {
    payload: { op: "finish", id: site },
  });
  check(
    (retry.data as { organization_id: string }).organization_id === admitted,
    "Verified completion is idempotent",
  );
  const prospect = await other.rpc("create_prospect", {
    payload: {
      organization_id: admitted,
      name: "Synthetic admitted lead",
      industry: "Cleaning",
      location: "Local",
      website: "https://example.test",
      source_type: "manual",
      source_notes: "Synthetic local fixture",
      social_urls: [],
      status: "Discovered",
    },
  });
  check(
    !prospect.error,
    `Admitted company can create its own CRM records: ${prospect.error?.message}`,
  );
  check(
    !(
      await owner.rpc("company_admission", {
        payload: { op: "suspend", id: site },
      })
    ).error,
    "Operator can suspend a company",
  );
  check(
    !(await other.from("organizations").select("id").eq("id", admitted)).data
      ?.length,
    "Suspension enforced by database membership boundary",
  );
  check(
    !(
      await other
        .from("businesses")
        .select("id")
        .eq("organization_id", admitted)
    ).data?.length,
    "Suspension blocks optimized business reads",
  );
  check(
    !(await other.from("leads").select("id").eq("organization_id", admitted))
      .data?.length,
    "Suspension blocks optimized pipeline reads",
  );
  check(
    !!(
      await owner.from("organizations").select("id").eq("id", admitted).single()
    ).data,
    "Operator retains scoped support access during suspension",
  );
  check(
    Number(
      sql(
        `select count(*) from private.company_admission_events where site_id='${site}';`,
      ),
    ) >= 4,
    "Admission events attributable and retained",
  );
} finally {
  sql(
    `update private.company_admission_config set enabled=false,verification_key=null where singleton;delete from private.platform_operators where user_id='${users[0]}';`,
  );
}
console.log(
  `${checks} blueprint, operational record, reference and verified-admission checks passed.`,
);
