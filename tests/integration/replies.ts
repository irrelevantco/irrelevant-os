import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { assertLocalTestEnvironment } from "./local-guard";
import { SENDER_EMAIL } from "../../src/lib/acquisition/contracts";
const { url, key } = assertLocalTestEnvironment();
const make = () =>
  createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
const owner = make(),
  other = make();
const run = randomUUID().slice(0, 8);
for (const [i, client] of [owner, other].entries()) {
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
  return { lead, email };
}
const call = (op: string, p: object) =>
  owner.rpc("reply_control", { org, p: { op, ...p } });
async function ok(op: string, p: object) {
  const r = await call(op, p);
  assert.equal(r.error, null, JSON.stringify(r.error));
  return r.data;
}
for (const choice of [
  "interested",
  "no_thanks",
  "wrong_contact",
  "not_now",
  "bounce",
  "auto_reply",
  "attach",
]) {
  const { lead, email } = await prospect(choice);
  const message = randomUUID();
  const mail = {
    message,
    thread: randomUUID(),
    received: new Date().toISOString(),
    classification: choice === "auto_reply" ? "auto_reply" : "genuine",
    subject: "Re: Spotlight",
    body: "Hello",
    address: choice === "attach" ? "unknown@example.org" : email,
    rfc: "<reply@example.test>",
  };
  assert.equal(await ok("sync", mail), true);
  assert.equal(await ok("sync", mail), false);
  const t = (
    await owner
      .from("lead_reply_threads")
      .select("*")
      .eq("gmail_thread_id", mail.thread)
      .single()
      .throwOnError()
  ).data;
  assert.equal(
    (await other.from("lead_reply_threads").select("*").eq("id", t.id)).data
      ?.length,
    0,
  );
  assert.ok(
    (
      await owner.rpc("reply_control", {
        org: foreign,
        p: { op: "phone", lead },
      })
    ).error,
  );
  if (choice === "auto_reply") {
    assert.equal(t.classification, "auto_reply");
    assert.equal(
      (await owner.from("suppressions").select("*").eq("to_email", email)).data
        ?.length,
      0,
    );
    continue;
  }
  if (choice === "attach") {
    assert.equal(t.classification, "unmatched");
    await ok("attach", { id: t.id, message, lead });
    assert.equal(
      (
        await owner
          .from("lead_reply_threads")
          .select("*")
          .eq("id", t.id)
          .single()
      ).data.classification,
      "genuine",
    );
    continue;
  }
  assert.equal(t.lead_id, lead);
  const claim = {
    id: t.id,
    message,
    address: email,
    hash: randomUUID().replaceAll("-", "").repeat(2),
    key: "test",
    runtime: "web",
    sender: SENDER_EMAIL,
    subject: "Re: Spotlight",
    body: "Test",
  };
  if (choice === "bounce" || choice === "interested") {
    const attempt = await ok("claim", claim);
    await ok("finish", {
      attempt,
      lead,
      result: choice === "bounce" ? "sent" : "unknown_outcome",
      provider: randomUUID(),
      latest: message,
    });
    assert.ok((await call("claim", claim)).error);
    if (choice === "bounce")
      await ok("sync", {
        ...mail,
        message: randomUUID(),
        received: new Date().toISOString(),
        classification: "bounce",
      });
  }
  if (choice !== "bounce")
    await ok("disposition", { id: t.id, message, choice, date: "2099-01-01" });
  const result = (await owner.from("leads").select("*").eq("id", lead).single())
    .data;
  assert.ok(result.last_replied_at);
  if (["wrong_contact", "no_thanks", "bounce"].includes(choice)) {
    assert.equal(
      (
        await owner
          .from("suppressions")
          .select("reason")
          .eq("to_email", email)
          .single()
      ).data?.reason,
      choice === "bounce"
        ? "hard_bounce"
        : choice === "no_thanks"
          ? "opt_out"
          : choice,
    );
    assert.ok((await call("claim", claim)).error);
    assert.equal(!!result.follow_up_date, choice === "wrong_contact");
  }
}
const { lead } = await prospect("phone");
await ok("phone", { lead });
const visit = {
  lead,
  start: "2099-01-01T15:00:00Z",
  source: "phone",
  summary: "Test",
  location: "Corry, PA",
};
const first = await ok("reserve", visit);
assert.equal(first.reply_thread_id, null);
assert.ok((await call("reserve", visit)).error);
await ok("book", { lead, booking: first.id, result: "cancelled" });
const second = await ok("reserve", visit);
await ok("book", { lead, booking: second.id, result: "unknown_outcome" });
assert.ok((await call("reserve", visit)).error);
await ok("book", {
  lead,
  booking: second.id,
  result: "confirmed",
  event: "mock",
});
assert.equal(
  (await owner.from("leads").select("*").eq("id", lead).single()).data
    .warm_status,
  "booked",
);
assert.equal(
  (await other.from("lead_bookings").select("*").eq("lead_id", lead)).data
    ?.length,
  0,
);
console.log(
  "Reply, suppression, timeout, phone booking and tenant checks passed.",
);
await ok("cancelled", { booking: second.id, lead });
assert.ok((await ok("reserve", visit)).id);
