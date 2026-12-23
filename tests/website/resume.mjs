// Local Chromium + disposable Unix-socket PostgreSQL only. No network mail.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import postgres from "postgres";
import { capture } from "../../src/lib/website/capture.ts";
import { websiteRPC } from "../../src/lib/website/rpc.ts";
import fixture from "./claim.json" with { type: "json" };
const host = process.env.TEST_PG_SOCKET;
if (!host?.startsWith("/") || host.includes(","))
  throw Error("Disposable socket required");
const db = postgres({
  host,
  database: "postgres",
  username: "postgres",
  onnotice: () => {},
});
const site = "http://127.0.0.1:3431",
  endpoint = "http://127.0.0.1:3432/api/website/capture";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
const rollback = new Error("Rollback");
let code, fragment;
Object.assign(process.env, {
  WEBSITE_ORIGIN: site,
  WEBSITE_RATE_SECRET: crypto.randomUUID(),
  RESEND_API_KEY: "local",
  WEBSITE_NOTIFY_TO: "local@example.test",
  WEBSITE_MAIL_FROM: "no-reply@mail.irrelevantco.online",
});
globalThis.fetch = async (url, options) => {
  if (url !== "https://api.resend.com/emails")
    throw Error("Unexpected network");
  const text = JSON.parse(options.body).text;
  if (text.includes("#resume=")) {
    code = text.match(/\n(\d{6})\n/)[1];
    fragment = text.split("#resume=")[1].split("\n")[0];
  }
  return Response.json({});
};
try {
  await db.begin(async (tx) => {
    assert((await tx`select inet_server_addr() is null as local`)[0].local);
    const api = websiteRPC((q, p) => tx.unsafe(q, p));
    const post = (body, key) =>
      capture(
        new Request(endpoint, {
          method: "POST",
          headers: {
            origin: site,
            "content-type": "application/json",
            ...(key ? { "idempotency-key": key } : {}),
          },
          body: JSON.stringify(body),
        }),
        api,
      );
    const email = crypto.randomUUID() + "@example.test";
    const id = crypto.randomUUID();
    assert.equal((await post({ ...fixture, contact: email }, id)).status, 200);
    const errors = [];
    async function open(link = false) {
      const p = await browser.newPage({
        viewport: { width: 390, height: 844 },
        reducedMotion: "reduce",
      });
      p.setDefaultTimeout(5500);
      p.on("pageerror", (e) => errors.push(e.name));
      await p.route("**/*", async (route) => {
        const r = route.request();
        const url = new URL(r.url());
        if (url.origin === site) return route.continue();
        if (url.href !== endpoint) return route.abort();
        const headers = {
          "Access-Control-Allow-Origin": site,
          "Access-Control-Allow-Headers": "content-type, idempotency-key",
        };
        if (r.method() === "OPTIONS")
          return route.fulfill({ status: 204, headers });
        const result = await post(
          r.postDataJSON(),
          r.headers()["idempotency-key"],
        );
        await route.fulfill({
          status: result.status,
          headers,
          json: await result.json(),
        });
      });
      await p.goto(site + "/" + (link ? "#resume=" + fragment : ""), {
        waitUntil: "domcontentloaded",
      });
      if (!link) {
        await p.click("#menuOpen");
        await p.getByText("Enter email code", { exact: true }).click();
        await p.fill("#returnContact", email);
        await p.fill("#resumeCode", code);
        await p.click("#resumeSubmit");
      }
      await p.waitForSelector("#resumeNotice:visible");
      assert(!p.url().includes("#resume"));
      return p;
    }
    const resend = async () => {
      await tx`delete from private.website_limits`;
      assert.equal((await post({ action: "email", email })).status, 202);
    };
    let p = await open(true);
    assert.equal(await p.inputValue("#demoWorkspace"), fixture.business);
    assert.equal(await p.inputValue("#when"), fixture.preferred);
    await p.click("#demoBuildBtn");
    await p.click('[data-challenge-task="schedule"]');
    await p.waitForTimeout(450);
    await p.close();
    console.log("Email link restored schedule and package");
    await resend();
    p = await open();
    await p.waitForSelector("#demoTasksStage:visible");
    assert.equal(
      await p.getAttribute('[data-challenge-task="schedule"]', "aria-pressed"),
      "true",
    );
    assert.equal(await p.textContent("#rankPrice"), "");
    for (const sel of [
      '[data-challenge-task="followup"]',
      ".task:not(.done)",
      '[data-challenge-task="lead"]',
      ".lead button",
      '[data-challenge-task="draft"]',
      ".draft button",
      "#choosePlanBtn",
    ]) {
      await p.locator(sel).first().click();
      await p.waitForTimeout(200);
    }
    await p.check('[data-tier="launch"] [data-film]');
    await p.click('[data-tier="launch"] [data-choose]');
    await p.waitForSelector("#planEmail:visible");
    await p.close();
    console.log(
      "Code restored partial demo, four server actions unlocked rank",
    );
    await resend();
    p = await open(true);
    await p.waitForSelector("#planEmail:visible");
    assert((await p.innerText("#planStatus")).includes("$737"));
    assert.equal(await p.locator("#setJump option:disabled").count(), 0);
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      0,
    );
    assert.equal(errors.length, 0);
    console.log(
      "New browser restored plan, Film and Pay without portal access",
    );
    throw rollback;
  });
} catch (e) {
  if (e !== rollback) {
    console.error(
      e.name,
      e.stack
        .split("\n")
        .filter((l) => l.includes("resume.mjs:"))
        .map((l) => l.slice(-22)),
    );
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  await db.end();
}
