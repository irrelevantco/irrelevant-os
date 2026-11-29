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
  "studio_preferences",
  "company_employees",
  "company_shifts",
  "studio_projects",
] as const;
try {
  assert.ifError(
    (
      await owner
        .from("studio_preferences")
        .insert({ organization_id: org, workflow: "company" })
    ).error,
  );
  checks++;
  const e = await owner
    .from("company_employees")
    .insert({
      organization_id: org,
      name: "Synthetic Ada",
      employee_code: "E1",
      work_email: "ada@example.test",
    })
    .select()
    .single();
  assert.ifError(e.error);
  const employee = e.data!;
  check(
    Boolean(
      (
        await owner.from("company_employees").insert({
          organization_id: org,
          name: "Duplicate",
          employee_code: "e1",
        })
      ).error,
    ),
    "Employee codes are case-insensitive within organization",
  );
  const window = {
    organization_id: org,
    employee_id: employee.id,
    starts_at: "2026-12-01T12:00:00Z",
    ends_at: "2026-12-01T20:00:00Z",
  };
  const shift = await owner
    .from("company_shifts")
    .insert(window)
    .select()
    .single();
  assert.ifError(shift.error);
  checks++;
  check(
    Boolean(
      (
        await owner
          .from("company_shifts")
          .insert({ ...window, starts_at: "2026-12-01T15:00:00Z" })
      ).error,
    ),
    "Overlapping shift rejected",
  );
  check(
    !(
      await owner.from("company_shifts").insert({
        ...window,
        starts_at: window.ends_at,
        ends_at: "2026-12-02T04:00:00Z",
      })
    ).error,
    "Adjacent shifts permitted",
  );
  const concurrent = await Promise.all(
    [1, 2].map(() =>
      owner.from("company_shifts").insert({
        ...window,
        starts_at: "2026-12-03T12:00:00Z",
        ends_at: "2026-12-03T20:00:00Z",
      }),
    ),
  );
  check(
    concurrent.filter((r) => !r.error).length === 1,
    "Concurrent overlapping requests create one shift",
  );
  assert.ifError(
    (
      await owner.from("studio_projects").insert({
        organization_id: org,
        id: "b".repeat(32),
        name: "Synthetic campaign",
        client: "Fixture",
      })
    ).error,
  );
  checks++;
  for (const db of [other, member, anon]) {
    for (const table of tables) {
      const r = await db.from(table).select("*").eq("organization_id", org);
      check(
        Boolean(r.error) || r.data?.length === 0,
        `${table} denies non-owner read`,
      );
    }
    check(
      Boolean(
        (
          await db
            .from("company_employees")
            .insert({ organization_id: org, name: "Intruder" })
        ).error,
      ),
      "Non-owner cannot add employees",
    );
    check(
      Boolean(
        (
          await db
            .from("studio_preferences")
            .upsert({ organization_id: org, workflow: "agency" })
        ).error,
      ),
      "Preset toggle cannot bypass authorization",
    );
    check(
      Boolean(
        (
          await db.from("studio_projects").insert({
            organization_id: org,
            id: "c".repeat(32),
            name: "Intruder",
          })
        ).error,
      ),
      "Non-owner cannot sync projects",
    );
  }
  check(
    Boolean(
      (
        await other
          .from("company_shifts")
          .insert({ ...window, organization_id: foreign })
      ).error,
    ),
    "Composite FK prevents foreign employee assignment",
  );
  // Owner of both workspaces still cannot silently move a record to another tenant.
  const own2 = (
    await owner.rpc("create_organization", {
      organization_name: `Synthetic second ${run}`,
    })
  ).data as string;
  check(
    Boolean(
      (
        await owner
          .from("company_employees")
          .update({ organization_id: own2 })
          .eq("id", employee.id)
      ).error,
    ),
    "Organization ownership is immutable",
  );
  assert.ifError(
    (
      await owner
        .from("company_shifts")
        .update({ status: "cancelled" })
        .eq("id", shift.data!.id)
    ).error,
  );
  check(
    !(await owner.from("company_shifts").insert(window)).error,
    "Cancellation releases planned time",
  );
  assert.ifError(
    (
      await owner
        .from("company_employees")
        .update({ status: "inactive" })
        .eq("id", employee.id)
    ).error,
  );
  check(
    Boolean(
      (
        await owner.from("company_shifts").insert({
          ...window,
          starts_at: "2026-12-04T12:00:00Z",
          ends_at: "2026-12-04T20:00:00Z",
        })
      ).error,
    ),
    "Inactive employees cannot receive new shifts",
  );
  assert.ifError(
    (
      await owner
        .from("studio_preferences")
        .update({ workflow: "agency" })
        .eq("organization_id", org)
    ).error,
  );
  check(
    (
      await owner
        .from("company_employees")
        .select("id")
        .eq("organization_id", org)
    ).data?.length === 1,
    "Workflow changes preserve employee data",
  );
  check(
    Number(
      sql(
        `select count(*) from public.audit_events where organization_id='${org}' and entity_type in ('company_employees','company_shifts','studio_projects','studio_preferences');`,
      ),
    ) >= 9,
    "Changes produce attributable audit events",
  );
  check(
    sql(
      `select count(*) from pg_class where relname in ('company_employees','company_shifts','studio_projects','studio_preferences') and relrowsecurity;`,
    ) === "4",
    "All new tables enforce RLS",
  );
  console.log(
    `${checks} Studio/company isolation, scheduling and preset checks passed.`,
  );
} finally {
  // Synthetic local fixture records only; never run this against hosted data.
  const orgs = sql(
    `select id from public.organizations where name like 'Synthetic%${run}';`,
  )
    .split("\n")
    .filter(Boolean)
    .map((v) => `'${v}'`)
    .join(",");
  if (orgs)
    sql(
      `delete from public.company_shifts where organization_id in (${orgs});delete from public.company_employees where organization_id in (${orgs});delete from public.studio_projects where organization_id in (${orgs});delete from public.studio_preferences where organization_id in (${orgs});`,
    );
}
