import {
  fees,
  hosting,
  rinsePrice,
  rinseDiscount,
} from "../../src/lib/website/intake.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { capture as handle } from "../../src/lib/website/capture.ts";
import { paypal as webhook } from "../../src/lib/website/paypal.ts";
import { websiteRPC } from "../../src/lib/website/rpc.ts";
import { invite, redeem } from "../../src/lib/neon/invite.ts";
export async function verify(query, prefix) {
  const portal = "https://preview.example.test",
    site = "https://site.example.test";
  const api = websiteRPC(query),
    POST = (req) => handle(req, api),
    receive = (req) => webhook(req, api);
  const fixture = JSON.parse(readFileSync("tests/website/claim.json", "utf8"));
  fixture.contact = prefix + "@example.test";
  fixture.business = prefix;
  const first = async (sql, params = []) =>
    Object.values((await query(sql, params))[0])[0];
  const key = crypto.randomUUID();
  let link, code;
  let sent = 0,
    status = "FAILURE";
  const json = (value) => Response.json(value);
  globalThis.fetch = async (endpoint, opts) => {
    const u = new URL(endpoint);
    if (u.hostname === "api.resend.com") {
      sent++;
      const text = JSON.parse(opts.body).text;
      if (text.includes("#resume=")) code = text.match(/\n(\d{6})\n/)[1];
      if (text.includes("#resume="))
        link = text.split("#resume=")[1].split("\n")[0];
      return json({ id: crypto.randomUUID() });
    }
    if (u.hostname === "api-m.sandbox.paypal.com")
      return json(
        u.pathname.includes("oauth2")
          ? { access_token: crypto.randomUUID() }
          : { verification_status: status },
      );
    throw Error("Unexpected fetch");
  };
  Object.assign(process.env, {
    WEBSITE_ORIGIN: site,
    WEBSITE_NOTIFY_TO: "inbox@example.test",
    WEBSITE_MAIL_FROM: "test@example.test",
  });
  for (const k of [
    "WEBSITE_RATE_SECRET",
    "RESEND_API_KEY",
    "PAYPAL_SANDBOX_ID",
    "PAYPAL_SANDBOX_SECRET",
    "PAYPAL_SANDBOX_WEBHOOK_ID",
  ])
    process.env[k] = crypto.randomUUID();
  const capture = (payload = fixture, id = key) =>
    POST(
      new Request(portal + "/api/website/capture", {
        method: "POST",
        headers: {
          origin: site,
          "idempotency-key": id,
          "content-type": "application/json",
        },
        body: JSON.stringify(payload),
      }),
    );
  assert.equal((await capture({ ...fixture, preferred: " " })).status, 400);
  const receipt = await capture();
  assert.equal(receipt.status, 200);
  const row = await receipt.json();
  assert.deepEqual(await (await capture()).json(), row);
  assert.equal(sent, 2);
  const recordTasks = async (id) => {
    for (const event of [
      { task: "schedule", value: true },
      { task: "followup", index: 0, value: true },
      { task: "lead", index: 0, value: 1 },
      { task: "draft", index: 0, value: true },
    ])
      assert.equal((await capture(event, id)).status, 200);
  };
  const update = (stage, id = key) =>
    capture(
      {
        selection: stage === "plan" ? "launch" : undefined,

        completed:
          stage === "ranked"
            ? { schedule: true, lead: true, followup: true, draft: true }
            : undefined,
        profile: {
          stage,
          workspace: prefix,
          modules: ["Drafts", "Schedule"],
        },
      },
      id,
    );
  assert.equal((await update("built", crypto.randomUUID())).status, 409);
  assert.equal((await update("plan")).status, 409);
  assert.equal((await update("built")).status, 200);
  assert.equal((await update("ranked")).status, 409);
  assert.equal((await capture({ task: "schedule", value: true })).status, 200);
  const verifyLink = () => capture({ action: "verify", token: link });
  assert.equal(
    (await capture({ action: "verify", token: link + "x" })).status,
    410,
  );
  assert.equal(
    (await capture({ action: "code", email: "other@example.test", code }))
      .status,
    410,
  );
  const partial = await (await verifyLink()).json();
  assert.equal(partial.stage, "built");
  assert.equal(partial.state.schedule, true);
  assert(!partial.fees && !partial.contact && !partial.submission);
  assert.equal((await verifyLink()).status, 410);
  await recordTasks(partial.key);
  for (const step of ["ranked", "free", "free"])
    assert.deepEqual(
      await (await update(step)).json(),
      step === "ranked"
        ? {
            tier: "launch",
            fees,
            hosting,
            rinsePrice,
            rinseDiscount,
            verifiedRinse: false,
            rinseAvailable: false,
          }
        : row,
    );
  assert.equal(
    await first(
      "select stage from private.website_demo_profiles where capture_id=$1",
      [row.id],
    ),
    "free",
  );
  console.log("Profile stored, wrong key rejected, free choice idempotent");
  assert.equal(
    await first(
      "select count(*)::int from private.website_requests where id=$1 and notified_at is not null",
      [row.id],
    ),
    1,
  );
  console.log("Capture and notification retries passed");
  assert.equal((await capture({ ...fixture, notes: "Changed" })).status, 409);
  assert.equal((await capture({ ...fixture, fax: "filled" })).status, 400);
  assert.equal(
    (
      await capture({
        ...fixture,
        recommendation: { ...fixture.recommendation, setup: 1 },
      })
    ).status,
    400,
  );
  await query(
    "update private.website_requests set created_at=created_at-interval '1 second' where id=$1",
    [row.id],
  );
  const second = crypto.randomUUID();
  assert.equal((await capture(fixture, second)).status, 200);
  assert.equal((await update("built", second)).status, 200);
  assert.equal((await update("plan", second)).status, 409);
  assert.equal((await capture({ rinse: "start" }, second)).status, 409);
  assert.equal(
    (await capture({ page: "rank", rinsePaid: true }, second)).status,
    400,
  );
  await recordTasks(second);
  assert.equal((await update("ranked", second)).status, 200);
  assert.equal((await update("plan", second)).status, 200);
  const plan = await (await verifyLink()).json();
  assert.equal(plan.state.selection, "launch");
  assert.equal(plan.checkout, null);
  const resend = () => capture({ action: "email", email: fixture.contact });
  assert.equal((await resend()).status, 202);
  assert.equal((await resend()).status, 429);
  const checkCode = (value) =>
    capture({ action: "code", email: fixture.contact, code: value });
  assert.equal((await checkCode("000000")).status, 410);
  const resumed = await (await checkCode(code)).json();
  assert.equal(resumed.invitation, "none");
  assert.equal(resumed.stage, "plan");
  assert.equal((await checkCode(code)).status, 410);
  assert.equal((await verifyLink()).status, 410);
  console.log("Recovery and plan gates passed");
  for (let i = 1; i < 3; i++)
    assert.equal(
      (await capture(fixture, crypto.randomUUID())).status,
      i === 2 ? 429 : 200,
    );
  console.log("conflict, honeypot, spoofed tier price, rate limit passed");
  const headers = {
    "content-type": "application/json",
    "paypal-auth-algo": "SHA256withRSA",
    "paypal-cert-url":
      "https://api.sandbox.paypal.com/v1/notifications/certs/TEST",
    "paypal-transmission-id": "sample",
    "paypal-transmission-sig": "test",
    "paypal-transmission-time": new Date().toISOString(),
  };
  const paypal = () =>
    receive(
      new Request(portal + "/api/website/paypal", {
        method: "POST",
        headers,
        body: JSON.stringify({
          id: prefix,
          event_type: "PAYMENT.CAPTURE.COMPLETED",
        }),
      }),
    );
  assert.equal((await paypal()).status, 403);
  assert.equal(
    await first(
      "select count(*)::int from private.website_paypal_events where event_id=$1",
      [prefix],
    ),
    0,
  );
  status = "SUCCESS";
  assert.equal((await paypal()).status, 204);
  assert.equal((await paypal()).status, 204);
  assert.equal(
    await first(
      "select count(*)::int from private.website_paypal_events where event_id=$1",
      [prefix],
    ),
    1,
  );
  assert.equal(
    await first(
      "select count(*)::int from private.portal_plans where capture_id=$1",
      [row.id],
    ),
    0,
  );
  console.log(
    "mock PayPal rejection, verification, deduplication, no provisioning passed",
  );
  const accounts = [];
  await assert.rejects(
    invite(query, {
      email: prefix + "-wrong@example.test",
      company: prefix,
      plan: "launch",
      captureId: row.id,
    }),
  );
  for (const plan of ["launch", "demo"]) {
    const email =
      plan === "launch" ? fixture.contact : prefix + "-demo@example.test";
    await invite(query, {
      email,
      company: prefix,
      plan,
      captureId: plan === "launch" ? row.id : undefined,
    });
    const identity = { email, id: crypto.randomUUID(), emailVerified: true };
    await assert.rejects(redeem(query, { ...identity, emailVerified: false }));
    const account = await redeem(query, identity);
    assert.equal(await redeem(query, identity), account);
    await assert.rejects(
      redeem(query, { ...identity, id: crypto.randomUUID() }),
    );
    const org = await first(
      "select organization_id from private.portal_plans where user_id=$1 and plan=$2",
      [account, plan],
    );
    assert.ok(org);
    accounts.push([account, org]);
  }
  const [[owner, real], [demo, org]] = accounts;
  assert.equal(
    await first("select name from public.organizations where id=$1", [real]),
    prefix,
  );
  assert.equal(
    await first(
      "select capture_id from private.portal_plans where organization_id=$1",
      [real],
    ),
    row.id,
  );
  console.log("Matching invite imported saved workspace");
  await query("select set_config('request.jwt.claim.sub',$1,true)", [demo]);
  await query("set local role authenticated", []);
  assert.equal(await first("select row_security_active('public.leads')"), true);
  assert.equal(await first("select auth.uid()"), demo);
  assert.equal(await first("select public.portal_access()"), true);
  assert.equal(await first("select public.portal_setup($1)", [real]), null);
  assert.equal(await first("select count(*)::int from public.leads"), 3);
  assert.equal(await first("select private.is_member($1)", [real]), false);
  assert.equal(await first("select private.is_owner($1)", [org]), false);
  assert.equal(
    await first(
      "select has_function_privilege('authenticated','public.portal_provision(uuid,text,text,uuid)','EXECUTE')",
    ),
    false,
  );
  await query("reset role", []);
  await query(
    "update private.portal_plans set expires_at=now()-interval '1 minute' where organization_id=$1",
    [org],
  );
  await query("set local role authenticated", []);
  assert.equal(await first("select public.portal_access()"), false);
  assert.equal(await first("select count(*)::int from public.leads"), 0);
  await query("select set_config('request.jwt.claim.sub',$1,true)", [owner]);
  assert.equal(await first("select private.is_owner($1)", [real]), true);
  assert.deepEqual(await first("select public.portal_setup($1)", [real]), {
    workspace: prefix,
    modules: ["Drafts", "Schedule"],
    plan: "launch",
  });
  assert.equal(await first("select count(*)::int from public.leads"), 0);
  console.log(
    "2 synthetic invite bindings. RLS isolation, owner access and demo expiry (3 → 0 leads) passed",
  );
  return row.id;
}
