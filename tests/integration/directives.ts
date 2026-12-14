import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { assertLocalTestEnvironment } from "./local-guard";
import {
  memorySchema,
  DEFAULT_MEMORY,
} from "../../src/lib/agent/directive-contracts";
import {
  rankLeads,
  contextSchema,
  nativeProposal,
} from "../../src/lib/agent/directive-core";
const { url, key } = assertLocalTestEnvironment();
const client = () =>
  createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
const owner = client(),
  outsider = client(),
  anon = client();
const run = randomUUID().slice(0, 8);
for (const [i, c] of [owner, outsider].entries())
  assert.equal(
    (
      await c.auth.signUp({
        email: `directives-${run}-${i}@example.test`,
        password: `Synthetic-${randomUUID()}!`,
      })
    ).error,
    null,
  );
const org = (
  await owner.rpc("create_organization", {
    organization_name: `Directives ${run}`,
  })
).data!;
await outsider.rpc("create_organization", {
  organization_name: `Other directives ${run}`,
});
let passed = 0;
const check = (value: unknown, label: string) => {
  assert.ok(value, label);
  passed++;
};
const rpc = async (op: string, p: Record<string, unknown> = {}) => {
  const r = await owner.rpc("directive_control", {
    org,
    payload: { op, ...p } as never,
  });
  assert.equal(r.error, null);
  return r.data as unknown as {
    memory: typeof DEFAULT_MEMORY;
    context: Parameters<typeof rankLeads>[0];
    queued: number;
    job: string;
    lease: string;
    name: string;
    website: string;
  };
};
const initial = await rpc("context");
check(
  memorySchema.parse(initial.memory).body === DEFAULT_MEMORY.body,
  "Exact default Memory Asset seeded",
);
const saved = (await rpc("save", {
  memory: {
    ...initial.memory,
    locations: ["Erie PA"],
    mode: "automatic_preparation",
  },
})) as unknown as typeof DEFAULT_MEMORY;
check(saved.revision === 2, "Owner Memory edit advances revision");
check(
  (await rpc("context")).memory.revision === 2,
  "Context load does not overwrite saved Memory",
);
check(
  Boolean(
    (
      await owner.rpc("directive_control", {
        org,
        payload: { op: "save", memory: initial.memory },
      })
    ).error,
  ),
  "Stale Memory edit rejected",
);
check(
  Boolean(
    (
      await outsider.rpc("directive_control", {
        org,
        payload: { op: "context" },
      })
    ).error,
  ),
  "Other organization owner denied",
);
check(
  Boolean(
    (await anon.rpc("directive_control", { org, payload: { op: "context" } }))
      .error,
  ),
  "Anonymous RPC denied",
);
check(
  (
    await outsider
      .from("agent_memory")
      .select("organization_id")
      .eq("organization_id", org)
  ).data?.length === 0,
  "Memory RLS prevents foreign reads",
);
check(
  Boolean(
    (
      await owner.rpc("directive_control", {
        org,
        payload: { op: "save", memory: { ...saved, daily_limit: 26 } },
      })
    ).error,
  ),
  "Daily limit cannot exceed 25 through RPC",
);
await owner.rpc("configure_agents", {
  org,
  config: {
    paused: false,
    daily_job_limit: 25,
    explee_daily_credit_limit: 0,
    sender_name: "Test Operator",
    sender_email: "contact.irrelevantcollective@gmail.com",
    postal_address: "123 Synthetic Test St",
  },
});
const ids: string[] = [];
for (let i = 0; i < 3; i++) {
  const r = await owner.rpc("create_prospect", {
    payload: {
      organization_id: org,
      name: `Native prospect ${run} ${i}`,
      industry: "Roofing",
      location: i === 2 ? "Buffalo NY" : "Erie PA",
      website: `https://native-${run}-${i}.example.org`,
      email: `public-${run}-${i}@example.test`,
    },
  });
  assert.equal(r.error, null);
  ids.push(r.data!);
}
await owner
  .from("suppressions")
  .insert({
    organization_id: org,
    to_email: `public-${run}-1@example.test`,
    reason: "Synthetic exclusion",
  });
const state = await rpc("context");
contextSchema.parse(state.context);
check(
  state.context.uncontacted === 2,
  "Suppressed leads excluded from live metrics",
);
check(
  rankLeads(state.context, memorySchema.parse(state.memory))[0].id === ids[0],
  "Saved Erie rules rank the local candidate first",
);
const queued = await rpc("prepare");
check(
  queued.queued === 2,
  "Native templates queue without any configured model",
);
check((await rpc("prepare")).queued === 0, "Daily queue is idempotent");
check(
  (await owner.rpc("claim_agent_job", { org })).data === null,
  "Generic workers cannot consume native Playbook jobs",
);
const job = await rpc("claim");
check(Boolean(job.job), "Owner claims one native request");
check(
  (await rpc("claim")) === null,
  "Only one active Playbook request per organization",
);
assert.equal(
  (
    await owner.rpc("playbook_control", {
      org,
      payload: {
        op: "finish",
        job: job.job,
        lease: job.lease,
        result: nativeProposal(
          job.name,
          job.website,
          memorySchema.parse(job.memory),
        ) as never,
      },
    })
  ).error,
  null,
);
const cards = (
  await owner.rpc("playbook_control", { org, payload: { op: "state" } })
).data as unknown as {
  cards: {
    proposal: boolean;
    points: { verification_status: string; last_researched_date: null }[];
  }[];
};
check(
  cards.cards.length === 1 && cards.cards[0].proposal,
  "Native proposal appears in the existing Playbook",
);
check(
  cards.cards[0].points.every(
    (p) =>
      p.verification_status === "unverified" && p.last_researched_date === null,
  ),
  "Templates never fabricate verified research",
);
check(
  (await owner.from("email_deliveries").select("id").eq("organization_id", org))
    .data?.length === 0,
  "Preparation sends and approves no email",
);
console.log(
  `${passed} directive integration checks passed. No model, website, Gmail or system command was invoked.`,
);
