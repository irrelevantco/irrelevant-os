import { db } from "./database.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { POST } from "../../src/app/api/website/capture/route.ts";
import { provision } from "../../scripts/provision-portal.ts";
import { POST as receive } from "../../src/app/api/website/paypal/route.ts";
const portal = "https://preview.example.test",
  site = "https://site.example.test",
  url = "https://staging.example.test";
delete process.env.RENDER;
delete process.env.IRRELEVANT_DESKTOP;
const fixture = JSON.parse(readFileSync("tests/website/claim.json", "utf8"));
const first = async (sql, values = []) =>
  Object.values((await db.query(sql, values)).rows[0])[0];
const key = crypto.randomUUID();
let sent = 0,
  status = "FAILURE",
  invitations = 0;
const json = (value) => Response.json(value);
globalThis.fetch = async (endpoint, opts) => {
  const u = new URL(endpoint);
  if (u.hostname === "api.resend.com") {
    sent++;
    return json({ id: crypto.randomUUID() });
  }
  if (u.hostname === "api-m.sandbox.paypal.com")
    return json(
      u.pathname.includes("oauth2")
        ? { access_token: crypto.randomUUID() }
        : { verification_status: status },
    );
  assert.equal(u.origin, url);
  const name = u.pathname.split("/").at(-1);
  const a = JSON.parse(opts.body);
  if (name === "website_demo_update")
    return json(
      await first("select public.website_demo_update($1,$2::jsonb)", [
        a.claim_key,
        JSON.stringify(a.setup),
      ]),
    );
  if (name === "website_capture")
    return json(
      await first("select public.website_capture($1,$2,$3::jsonb)", [
        a.request_id,
        a.source_hash,
        JSON.stringify(a.submission),
      ]),
    );
  if (name === "website_notified") {
    await db.query("select public.website_notified($1)", [a.capture_id]);
    return json(null);
  }
  if (name === "website_paypal_event") {
    await db.query("select public.website_paypal_event($1,$2)", [
      a.event_id,
      a.event_kind,
    ]);
    return json(null);
  }
  throw Error("Unexpected fetch");
};
Object.assign(process.env, {
  SUPABASE_URL: url,
  WEBSITE_STAGE: "preview",
  WEBSITE_STAGING_SUPABASE_URL: url,
  WEBSITE_ORIGIN: site,
  WEBSITE_NOTIFY_TO: "inbox@example.test",
  WEBSITE_MAIL_FROM: "test@example.test",
});
for (const k of [
  "WEBSITE_STAGING_SECRET_KEY",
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
assert.equal(sent, 1);
const update = (stage, id = key) =>
  capture(
    {
      profile: {
        stage,
        workspace: "Custom Test",
        modules: ["Drafts", "Schedule"],
      },
    },
    id,
  );
assert.equal((await update("built", crypto.randomUUID())).status, 409);
assert.equal((await update("plan")).status, 409);
for (const step of ["built", "ranked", "free", "free"])
  assert.deepEqual(await (await update(step)).json(), row);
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
console.log("capture", row.id, "1 row, 1 mock notification on retry");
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
const second = crypto.randomUUID();
assert.equal((await capture(fixture, second)).status, 200);
assert.equal((await update("built", second)).status, 200);
assert.equal((await update("plan", second)).status, 409);
assert.equal((await update("ranked", second)).status, 200);
assert.equal((await update("plan", second)).status, 200);
console.log("Plan choice required rank and did not provision");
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
        id: "sample-event",
        event_type: "PAYMENT.CAPTURE.COMPLETED",
      }),
    }),
  );
assert.equal((await paypal()).status, 403);
assert.equal(
  await first("select count(*)::int from private.website_paypal_events"),
  0,
);
status = "SUCCESS";
assert.equal((await paypal()).status, 204);
assert.equal((await paypal()).status, 204);
assert.equal(
  await first("select count(*)::int from private.website_paypal_events"),
  1,
);
assert.equal(await first("select count(*)::int from private.portal_plans"), 0);
console.log(
  "mock PayPal rejection, verification, deduplication, no provisioning passed",
);
const accounts = [];
for (const plan of ["launch", "demo"]) {
  const account = crypto.randomUUID();
  const admin = {
    auth: {
      admin: {
        createUser: async ({ email, app_metadata }) => {
          await db.query(
            "insert into auth.users(id,email,raw_app_meta_data) values($1,$2,$3::jsonb)",
            [account, email, JSON.stringify(app_metadata)],
          );
          return { data: { user: { id: account } } };
        },
        generateLink: async () => ({
          data: {
            user: { id: account },
            properties: { hashed_token: "a".repeat(64) },
          },
        }),
      },
    },
    rpc: async (name, a) => {
      assert.equal(name, "portal_provision");
      return {
        data: await first("select public.portal_provision($1,$2,$3,$4)", [
          a.account,
          a.company,
          a.chosen_plan,
          a.capture_id,
        ]),
      };
    },
  };
  const invite = await provision(
    {
      email: plan === "launch" ? fixture.contact : plan + "@example.test",
      captureId: plan === "launch" ? row.id : undefined,
      company: "Synthetic Test",
      plan,
    },
    admin,
    portal,
    async (email, link) => {
      assert.equal(new URL(link).pathname, "/auth/confirm");
      invitations++;
    },
  );
  accounts.push([account, invite.organization_id]);
  assert.equal(
    await first(
      "select plan from private.portal_plans where organization_id=$1",
      [invite.organization_id],
    ),
    plan,
  );
  console.log(
    plan,
    invite.organization_id,
    await first(
      "select role from public.organization_members where user_id=$1",
      [account],
    ),
  );
}
assert.equal(invitations, 2);
const [[owner, real], [demo, org]] = accounts;
assert.equal(
  await first("select name from public.organizations where id=$1", [real]),
  "Custom Test",
);
assert.equal(
  await first(
    "select capture_id from private.portal_plans where organization_id=$1",
    [real],
  ),
  row.id,
);
console.log("Matching invite imported saved workspace");
await db.query("select set_config('request.jwt.claim.sub',$1,false)", [demo]);
await db.exec("set role authenticated");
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
await db.exec(
  "reset role; update private.portal_plans set expires_at=now()-interval '1 minute' where plan='demo';set role authenticated;",
);
assert.equal(await first("select public.portal_access()"), false);
assert.equal(await first("select count(*)::int from public.leads"), 0);
await db.query("select set_config('request.jwt.claim.sub',$1,false)", [owner]);
assert.equal(await first("select private.is_owner($1)", [real]), true);
assert.deepEqual(await first("select public.portal_setup($1)", [real]), {
  workspace: "Custom Test",
  modules: ["Drafts", "Schedule"],
  plan: "launch",
});
assert.equal(await first("select count(*)::int from public.leads"), 0);
console.log(
  "2 mock invites. RLS isolation, owner access and demo expiry (3 → 0 leads) passed",
);
await db.close();
