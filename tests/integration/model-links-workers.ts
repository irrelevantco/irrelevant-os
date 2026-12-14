import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { randomUUID, createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { assertLocalTestEnvironment } from "./local-guard";
import { randomToken, tokenHash } from "../../src/lib/models/links";
const { url, key } = assertLocalTestEnvironment(),
  db = createClient(url, key, { auth: { persistSession: false } }),
  other = createClient(url, key, { auth: { persistSession: false } }),
  anon = createClient(url, key, { auth: { persistSession: false } }),
  run = randomUUID().slice(0, 8);
for (const [n, c] of [db, other].entries())
  assert.equal(
    (
      await c.auth.signUp({
        email: `links-${run}-${n}@example.test`,
        password: `Synthetic-${randomUUID()}!`,
      })
    ).error,
    null,
  );
const org = (
    await db.rpc("create_organization", { organization_name: `Links ${run}` })
  ).data!,
  orgB = (
    await db.rpc("create_organization", { organization_name: `Links B ${run}` })
  ).data!;
const user = (await db.auth.getUser()).data.user!;
let passed = 0;
const check = (v: unknown, label: string) => {
  assert.ok(v, label);
  passed++;
};
const rpc = async (
  op: string,
  p: Record<string, unknown> = {},
  organization = org,
) => {
  const r = await db.rpc("connection_link_control", {
    org: organization,
    payload: { op, ...p },
  });
  assert.equal(r.error, null);
  return r.data as Record<string, unknown>;
};
const sql = (query: string) => {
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
    { input: query, encoding: "utf8" },
  );
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
};
async function link(
  provider_kind = "openai",
  extra: Record<string, unknown> = {},
) {
  const token = randomToken(),
    hash = tokenHash(token),
    created = await rpc("create", {
      provider_kind,
      token_hash: hash,
      ...extra,
    });
  check(!!created.id, "link created");
  return { token, hash, id: created.id as string };
}
const first = await link();
check(
  !JSON.stringify(await rpc("list")).includes(first.token),
  "state never returns raw token",
);
check(
  !!(await rpc("inspect", { token_hash: first.hash })).organization_id,
  "valid link inspected without consuming",
);
check(
  !!(await rpc("inspect", { token_hash: first.hash }, orgB)).error,
  "same owner cannot redeem orgA link into orgB",
);
check(
  !!(
    await other.rpc("connection_link_control", {
      org,
      payload: { op: "approve", token_hash: first.hash },
    })
  ).error,
  "foreign owner cannot redeem",
);
check(
  (await rpc("approve", { token_hash: first.hash })).approved,
  "explicit approval consumes",
);
check(
  !!(await rpc("approve", { token_hash: first.hash })).error,
  "reuse rejected",
);
const revoked = await link();
await rpc("revoke", { id: revoked.id });
check(
  !!(await rpc("approve", { token_hash: revoked.hash })).error,
  "revoked link rejected",
);
const expired = await link();
sql(
  `update public.connection_links set expires_at=now()-interval '1 second' where id='${expired.id}';`,
);
check(
  !!(await rpc("approve", { token_hash: expired.hash })).error,
  "expired link rejected",
);
check(
  sql(
    `select count(*) from private.connection_link_events where link_id='${expired.id}' and action='expired'`,
  ).trim() === "1",
  "expiration audited",
);
const secret = randomToken(),
  poll = randomToken(),
  pair = await link("paired_pc", {
    desktop_poll_hash: tokenHash(poll),
    device_secret_hash: tokenHash(secret),
    device_name: "Synthetic Windows",
  });
const before = await anon.rpc("worker_exchange", {
  credential: secret,
  payload: { op: "claim" },
});
check(
  before.error?.code === "28000",
  "unapproved desktop challenge cannot claim",
);
const approval = await rpc("approve", { token_hash: pair.hash });
check(
  !JSON.stringify(approval).includes(secret) &&
    !JSON.stringify(approval).includes(poll) &&
    !JSON.stringify(approval).includes("secret_hash"),
  "phone approval gets no worker secret",
);
check(
  (
    await anon.rpc("worker_exchange", {
      credential: tokenHash(secret),
      payload: { op: "claim" },
    })
  ).error?.code === "28000",
  "stored credential hash cannot be replayed as a bearer secret",
);
const pairState = await anon.rpc("desktop_pair_status", {
  challenge: poll,
});
check(
  (pairState.data as { approved: boolean }).approved,
  "only desktop challenge can confirm pairing",
);
check(
  !JSON.stringify(pairState.data).includes(secret),
  "pairing status never returns raw credential",
);
await db.rpc("configure_agents", {
  org,
  config: {
    paused: false,
    daily_job_limit: 25,
    explee_daily_credit_limit: 0,
    sender_name: "Test",
    sender_email: "contact.irrelevantcollective@gmail.com",
    postal_address: "123 Synthetic St",
  },
});
assert.equal(
  (
    await db.rpc("create_prospect", {
      payload: {
        organization_id: org,
        name: `PC prospect ${run}`,
        industry: "Roofing",
        location: "Erie PA",
        website: `https://pc-${run}.example.org`,
        email: `pc-${run}@example.test`,
      },
    })
  ).error,
  null,
);
const queued = await db.rpc("model_hub_control", {
  org,
  payload: { op: "queue" },
});
check(
  (queued.data as { queued: number }).queued === 1,
  "phone queues existing bounded Playbook job",
);
check(
  (await db.rpc("directive_control", { org, payload: { op: "claim" } }))
    .data === null,
  "native worker cannot steal paired job",
);
await db.rpc("agent_chat_control", {
  org,
  payload: {
    op: "settings",
    provider: "ollama",
    model: "irrelevant-agent:8b",
    use_activity: false,
    daily_paid_usd: 0,
    paid_approved: false,
  },
});
check(
  (await db.rpc("playbook_control", { org, payload: { op: "claim" } })).data ===
    null,
  "inline Ollama worker cannot steal a paired task",
);
const claims = await Promise.all([
  anon.rpc("worker_exchange", {
    credential: secret,
    payload: { op: "claim" },
  }),
  anon.rpc("worker_exchange", {
    credential: secret,
    payload: { op: "claim" },
  }),
]);
check(
  claims.filter((r) => r.data).length === 1,
  "atomic claim returns task once",
);
const task = claims.find((r) => r.data)!.data as {
  id: string;
  lease: string;
  context: number;
  version: number;
};
check(
  task.context === 4096 && task.version === 1,
  "task version and 4K profile bounded",
);
const state = await db.rpc("model_hub_control", {
  org,
  payload: { op: "state" },
});
check(
  !JSON.stringify(state.data).includes(tokenHash(secret)),
  "owner state strips worker secret hash",
);
const workerId = (pairState.data as { worker_id: string }).worker_id;
await db.rpc("model_hub_control", {
  org,
  payload: { op: "revoke_worker", id: workerId },
});
check(
  (
    await anon.rpc("worker_exchange", {
      credential: secret,
      payload: { op: "claim" },
    })
  ).error?.code === "28000",
  "revocation rejects next claim immediately",
);
check(
  sql(`select status from public.agent_tasks where id='${task.id}'`).trim() ===
    "unknown_outcome",
  "revoked active task is never retried",
);
check(
  !!(await anon.from("model_connections").select("*")).error,
  "anonymous connections table denied",
);
const timeoutSecret = randomToken(),
  timeoutPoll = randomToken(),
  timeoutPair = await link("paired_pc", {
    desktop_poll_hash: tokenHash(timeoutPoll),
    device_secret_hash: tokenHash(timeoutSecret),
    device_name: "Synthetic timeout PC",
  });
await rpc("approve", { token_hash: timeoutPair.hash });
await db.rpc("create_prospect", {
  payload: {
    organization_id: org,
    name: `Timeout ${run}`,
    industry: "Roofing",
    location: "Erie PA",
    website: `https://timeout-${run}.example.org`,
    email: `timeout-${run}@example.test`,
  },
});
await db.rpc("model_hub_control", { org, payload: { op: "queue" } });
const timed = (
  await anon.rpc("worker_exchange", {
    credential: timeoutSecret,
    payload: { op: "claim" },
  })
).data as { id: string };
check(!!timed?.id, "second device receives a new bounded task");
sql(
  `update public.agent_tasks set lease_until=now()-interval '1 second' where id='${timed.id}';`,
);
check(
  (
    await anon.rpc("worker_exchange", {
      credential: timeoutSecret,
      payload: { op: "claim" },
    })
  ).data === null,
  "expired task is not reclaimed",
);
check(
  sql(
    `select status||':'||unknown_outcome from public.agent_tasks where id='${timed.id}'`,
  ).trim() === "unknown_outcome:true",
  "timeout recorded as unknown outcome without retry",
);
const save = await db.rpc("model_hub_control", {
  org,
  payload: {
    op: "save",
    provider_kind: "openai",
    base_url: "https://api.openai.com/v1",
    model_id: "synthetic-model",
    encrypted_key: "synthetic-ciphertext-only",
    expected_revision: null,
    usage_enabled: false,
  },
});
check(!save.error, "encrypted provider metadata can be saved");
check(
  !JSON.stringify(save.data).includes("synthetic-ciphertext-only"),
  "ciphertext never enters client state projection",
);
await db.rpc("model_hub_control", {
  org,
  payload: { op: "remove", provider_kind: "openai" },
});
check(
  !!(
    await db.rpc("model_hub_control", {
      org,
      payload: {
        op: "save",
        provider_kind: "openai",
        base_url: "https://api.openai.com/v1",
        model_id: "synthetic-model",
        encrypted_key: "synthetic-ciphertext-only",
        expected_revision: 1,
        usage_enabled: false,
      },
    })
  ).error,
  "late verification cannot resurrect a disconnected credential",
);
const sessions = await db.rpc("operator_sessions", { payload: { op: "list" } });
assert.equal(sessions.error, null);
const current = (
  sessions.data as unknown as { id: string; current: boolean }[]
).find((s) => s.current)!;
check(!!current, "current Supabase session listed");
await db.rpc("operator_sessions", {
  payload: { op: "revoke", id: current.id },
});
check(
  !(await db.rpc("operator_sessions", { payload: { op: "active" } })).data
    ?.active,
  "revoked JWT cannot pass application session gate",
);
console.log(
  `${passed} model/link/worker checks passed; local synthetic fixtures only. User ${createHash("sha256").update(user.id).digest("hex").slice(0, 8)}`,
);
