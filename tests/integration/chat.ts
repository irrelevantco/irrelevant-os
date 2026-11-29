import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database, Json } from "../../src/lib/supabase/database.types";
import { assertLocalTestEnvironment } from "./local-guard";
const { url, key } = assertLocalTestEnvironment();
const make = () =>
  createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
const a = make(),
  b = make(),
  member = make(),
  anonymous = make();
const run = randomUUID().slice(0, 8);
const users: string[] = [];
let checks = 0;
const check = (ok: unknown, label: string) => {
  assert.ok(ok, label);
  checks++;
};
function sql(query: string) {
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
      "-U",
      "postgres",
      "-d",
      "postgres",
      "-At",
    ],
    { input: query, encoding: "utf8" },
  );
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim();
}
for (const [i, db] of [a, b, member].entries()) {
  const r = await db.auth.signUp({
    email: `chat-${run}-${i}@example.test`,
    password: `Synthetic-${randomUUID()}!`,
  });
  assert.ok(
    r.data.session,
    r.error?.message ?? "Synthetic local session required",
  );
  users.push(r.data.user!.id);
}
const org = (
  await a.rpc("create_organization", {
    organization_name: `Synthetic Chat ${run}`,
  })
).data!;
const foreign = (
  await b.rpc("create_organization", {
    organization_name: `Synthetic Other Chat ${run}`,
  })
).data!;
sql(
  `insert into public.organization_members(organization_id,user_id,role) values('${org}','${users[2]}','member');`,
);
const call = (db: typeof a, o: string, payload: Json) =>
  db.rpc("agent_chat_control", { org: o, payload });
const requestSchema = z.object({
  replay: z.boolean(),
  request: z.object({
    id: z.uuid(),
    thread_id: z.uuid(),
    assistant_id: z.uuid(),
    lease_token: z.uuid().optional(),
  }),
});
try {
  check(
    Boolean((await call(anonymous, org, { op: "state" })).error),
    "Anonymous RPC denied",
  );
  check(
    Boolean((await call(member, org, { op: "state" })).error),
    "Members cannot read owner conversations",
  );
  check(
    Boolean((await call(b, org, { op: "state" })).error),
    "Foreign owner cannot read chat state",
  );
  assert.ifError(
    (await call(a, org, { op: "memory_save", body: "Prefer morning calls" }))
      .error,
  );
  checks++;
  const rows = await b
    .from("agent_chat_memories")
    .select("*")
    .eq("organization_id", org);
  assert.ifError(rows.error);
  check(rows.data?.length === 0, "Memory RLS isolates organizations");
  check(
    Boolean(
      (
        await a
          .from("agent_chat_memories")
          .insert({ organization_id: org, user_id: users[0], body: "Bypass" })
      ).error,
    ),
    "Direct memory writes denied",
  );
  const id = randomUUID();
  const p = {
    op: "start",
    request_id: id,
    thread_id: null,
    text: "Synthetic snapshot",
    provider: "workspace",
    model: "Workspace guide",
    reserved_usd: 0,
  };
  const first = await call(a, org, p);
  assert.ifError(first.error);
  const started = requestSchema.parse(first.data);
  check(!started.replay, "First turn reserved once");
  const replay = await call(a, org, p);
  assert.ifError(replay.error);
  check(
    requestSchema.parse(replay.data).replay,
    "Idempotent request replays without a new generation",
  );
  check(
    Boolean((await call(a, org, { ...p, text: "Different prompt" })).error),
    "Same request ID cannot change its prompt",
  );
  check(
    Boolean((await call(a, org, { ...p, request_id: randomUUID() })).error),
    "Concurrent generation is bounded",
  );
  check(
    Boolean((await call(b, foreign, { ...p })).error),
    "Request IDs cannot reveal another owner's response",
  );
  check(
    Boolean(
      (
        await call(a, org, {
          op: "finish",
          request_id: id,
          lease_token: randomUUID(),
          status: "complete",
          body: "Forged",
        })
      ).error,
    ),
    "Wrong response lease rejected",
  );
  const proposal = await call(a, org, {
    op: "propose",
    request_id: id,
    lease_token: started.request.lease_token!,
    kind: "resume",
    lead_id: null,
  });
  check(
    Boolean(
      (
        await call(a, org, {
          op: "finish",
          request_id: id,
          status: "complete",
          body: "No lease",
        })
      ).error,
    ),
    "Missing response lease rejected",
  );
  check(
    Boolean(
      (await call(a, org, { op: "propose", request_id: id, kind: "resume" }))
        .error,
    ),
    "Missing proposal lease rejected",
  );
  assert.ifError(proposal.error);
  const action = z.object({ id: z.uuid() }).parse(proposal.data);
  check(
    Boolean(
      (
        await call(a, org, {
          op: "propose",
          request_id: id,
          lease_token: started.request.lease_token!,
          kind: "send_email",
        })
      ).error,
    ),
    "No sending proposal exists",
  );
  const claim = await call(a, org, { op: "action_claim", id: action.id });
  assert.ifError(claim.error);
  check(
    z.object({ claimed: z.boolean() }).parse(claim.data).claimed,
    "Action claimed once",
  );
  const repeat = await call(a, org, { op: "action_claim", id: action.id });
  check(
    !z.object({ claimed: z.boolean().optional() }).parse(repeat.data).claimed,
    "Action replay cannot run another job",
  );
  assert.ifError(
    (
      await call(a, org, {
        op: "finish",
        request_id: id,
        lease_token: started.request.lease_token!,
        status: "complete",
        body: "Recorded synthetic reply",
        estimated_usd: 0,
      })
    ).error,
  );
  checks++;
  const saved = await a
    .from("agent_chat_messages")
    .select("role,body")
    .eq("thread_id", started.request.thread_id)
    .order("created_at");
  assert.ifError(saved.error);
  check(
    saved.data?.[0].role === "user" && saved.data?.[1].role === "assistant",
    "User message precedes assistant in a turn",
  );
  for (const db of [b, member, anonymous]) {
    const read = await db
      .from("agent_chat_messages")
      .select("*")
      .eq("thread_id", started.request.thread_id);
    check(
      Boolean(read.error) || read.data?.length === 0,
      "History cannot cross author/tenant boundary",
    );
  }
  check(
    Boolean(
      (
        await call(b, foreign, {
          op: "state",
          thread_id: started.request.thread_id,
        })
      ).error,
    ),
    "Explicit foreign thread lookup denied",
  );
  assert.ifError(
    (
      await call(a, org, {
        op: "settings",
        provider: "chatgpt",
        model: "synthetic-chatgpt-model",
        daily_paid_usd: 0,
        use_activity: false,
      })
    ).error,
  );
  check(
    Boolean(
      (
        await call(a, org, {
          op: "settings",
          provider: "chatgpt",
          model: "synthetic-chatgpt-model",
          daily_paid_usd: 0.01,
        })
      ).error,
    ),
    "ChatGPT plan rejects an API-dollar allowance",
  );
  check(
    Boolean(
      (
        await call(a, org, {
          ...p,
          request_id: randomUUID(),
          provider: "chatgpt",
          reserved_usd: 0.01,
        })
      ).error,
    ),
    "ChatGPT plan cannot reserve API spending",
  );
  const planTurn = requestSchema.parse(
    (
      await call(a, org, {
        ...p,
        request_id: randomUUID(),
        provider: "chatgpt",
        reserved_usd: 0,
      })
    ).data,
  );
  assert.ifError(
    (
      await call(a, org, {
        op: "finish",
        request_id: planTurn.request.id,
        lease_token: planTurn.request.lease_token!,
        status: "complete",
        body: "Synthetic plan turn without inference",
        estimated_usd: 0,
      })
    ).error,
  );
  checks++;
  assert.ifError(
    (
      await call(a, org, {
        op: "settings",
        provider: "openai",
        model: "",
        daily_paid_usd: 0.8,
        paid_approved: true,
        use_activity: false,
      })
    ).error,
  );
  const paid = await call(a, org, {
    ...p,
    request_id: randomUUID(),
    text: "Synthetic reservation only; no API call",
    provider: "openai",
    reserved_usd: 0.6,
    server_daily_cap: 0.8,
  });
  assert.ifError(paid.error);
  const paidTurn = requestSchema.parse(paid.data);
  await call(a, org, {
    op: "finish",
    request_id: paidTurn.request.id,
    lease_token: paidTurn.request.lease_token!,
    status: "complete",
    body: "Synthetic estimated usage",
    estimated_usd: 0.01,
  });
  // Re-approval is explicit and still cannot refund the reservation.
  assert.ifError(
    (
      await call(a, org, {
        op: "settings",
        provider: "openai",
        model: "",
        daily_paid_usd: 0.8,
        paid_approved: true,
        use_activity: false,
      })
    ).error,
  );
  assert.ifError(
    (
      await call(a, org, {
        op: "forget",
        thread_id: paidTurn.request.thread_id,
      })
    ).error,
  );
  checks++;
  check(
    Boolean(
      (
        await call(a, org, {
          ...p,
          request_id: randomUUID(),
          provider: "openai",
          reserved_usd: 0.3,
          server_daily_cap: 0.8,
        })
      ).error,
    ),
    "Deleting chat does not reset the paid allowance",
  );
  assert.ifError(
    (
      await call(b, foreign, {
        op: "settings",
        provider: "openai",
        model: "",
        daily_paid_usd: 0.8,
        paid_approved: true,
        use_activity: false,
      })
    ).error,
  );
  check(
    Boolean(
      (
        await call(b, foreign, {
          ...p,
          request_id: randomUUID(),
          provider: "openai",
          reserved_usd: 0.25,
          server_daily_cap: 0.8,
        })
      ).error,
    ),
    "Configured server daily cap below $1 is enforced across workspaces",
  );
  const uncertain = requestSchema.parse(
    (
      await call(b, foreign, {
        ...p,
        request_id: randomUUID(),
        provider: "openai",
        reserved_usd: 0.1,
        server_daily_cap: 0.8,
      })
    ).data,
  );
  assert.ifError(
    (
      await call(b, foreign, {
        op: "finish",
        request_id: uncertain.request.id,
        lease_token: uncertain.request.lease_token!,
        status: "stopped",
        body: "Partial fixture",
        estimated_usd: null,
      })
    ).error,
  );
  check(
    z
      .object({ settings: z.object({ provider: z.string() }) })
      .parse((await call(b, foreign, { op: "state" })).data).settings
      .provider === "workspace",
    "Unknown provider usage resets paid selection",
  );
  const blocked = await call(a, org, {
    ...p,
    request_id: randomUUID(),
    provider: "openai",
    reserved_usd: 0.01,
    server_daily_cap: 0.8,
  });
  check(
    Boolean(blocked.error?.message.includes("usage is uncertain")),
    "Unknown provider usage holds paid requests across organizations",
  );
  check(
    sql(
      "select count(*) from pg_class where relname like 'agent_chat_%' and relnamespace='public'::regnamespace and relkind='r' and relrowsecurity",
    ) === "6",
    "All six chat tables have RLS",
  );
  check(
    sql(
      "select prosecdef from pg_proc where oid='public.agent_chat_control(uuid,jsonb)'::regprocedure",
    ) === "f",
    "Public chat wrapper is an invoker",
  );
  console.log(
    `${checks} chat isolation, lease, idempotency, proposal and allowance checks passed. No model API was called.`,
  );
} finally {
  // Synthetic loopback-only usage rows must not consume the personal development allowance.
  sql(
    `delete from public.agent_chat_requests where user_id in ('${users[0]}','${users[1]}','${users[2]}');`,
  );
  await Promise.all([
    a.auth.signOut(),
    b.auth.signOut(),
    member.auth.signOut(),
  ]);
}
