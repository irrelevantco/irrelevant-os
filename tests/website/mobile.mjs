import {
  fees,
  hosting,
  rinsePrice,
  rinseDiscount,
} from "../../src/lib/website/intake.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  for (const decision of ["free", "plan", "site"]) {
    const posts = [],
      errors = [];
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(4200);
    p.on(
      "pageerror",
      (e) => (console.error(e.message), errors.push(e.message)),
    );
    await p.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname !== "127.0.0.1") return route.abort();
      if (url.pathname === "/api/website/capture") {
        if (route.request().method() === "POST")
          posts.push([
            route.request().headers()["idempotency-key"],
            route.request().postDataJSON(),
          ]);
        return route.fulfill({
          headers: {
            "Access-Control-Allow-Origin": "http://127.0.0.1:3431",
            "Access-Control-Allow-Headers": "content-type, idempotency-key",
          },
          json:
            posts.at(-1)?.[1]?.profile?.stage === "ranked"
              ? {
                  tier: "launch",
                  fees,
                  hosting,
                  rinsePrice,
                  rinseDiscount,
                  verifiedRinse: false,
                  rinseAvailable: false,
                }
              : { id: crypto.randomUUID() },
        });
      }
      return route.continue();
    });
    const locked = async (count) => {
      assert.equal(await p.locator("#setJump option:disabled").count(), count);
      assert.equal(await p.isVisible("#rank"), false);
      assert.equal(await p.isVisible("#approved"), false);
      assert.equal(await p.textContent("#rankPrice"), "");
    };
    await p.goto("http://127.0.0.1:3431/#approved");
    await locked(4);
    await p.goto("http://127.0.0.1:3431/?test#build");
    assert.equal(
      await p.locator(".topbar-in a").last().getAttribute("href"),
      "http://127.0.0.1:3432/portal",
    );
    assert.equal(await p.locator("body.os-unlocked").count(), 0);
    if (decision === "free" && process.env.REVIEW_DIR)
      await p.screenshot({ path: process.env.REVIEW_DIR + "/v4-build.png" });
    const picks = [];
    for (let i of [0, 0, 1, decision === "site" ? 1 : 0]) {
      const choice = p.locator("#flowStage .choice-card").nth(i);
      picks.push(await choice.locator("b").first().innerText());
      if (picks.length === 4)
        assert(!/\$[0-9]/.test(await p.innerText("#flowStage")));
      await choice.click();
      if (picks.length === 4 && decision === "site")
        assert.match(await p.innerText("#flowStage"), /\$97/);
      if (picks.length === 3) {
        assert.equal(await p.locator("#flowStage .bump-frame").count(), 0);
      }
      await p.click("#handNext");
    }
    const summary = await p.locator("#packageReadoutText").textContent();
    for (const label of picks.slice(0, 3)) assert(summary.includes(label));
    await p.waitForTimeout(500);
    console.log(
      "step",
      await p
        .locator("#requestForm")
        .innerText()
        .then((s) => s.slice(0, 90)),
    );
    if (await p.locator('[data-value="Free Spotlight visit"]').isVisible())
      await p.locator('[data-value="Free Spotlight visit"]').click();
    for (const [id, v] of Object.entries({
      bizName: "Test Company",
      yourName: "Test Person",
      contactInfo: "tester@example.test",
      town: "Test Town",
      when: "Flexible",
      notes: "Synthetic only",
    })) {
      await p.waitForTimeout(410);
      if (id === "when") {
        const next = p.locator("#requestForm [data-q-next]");
        const back = p.locator("#requestForm [data-q-back]");
        const date = p.locator("#visitDate"),
          time = p.locator("#visitTime");
        await next.click();
        assert.match(await p.innerText("#visitError"), /MM.DD.YYYY/);
        await date.fill("02/30/2099");
        await next.click();
        assert.equal(await date.getAttribute("aria-invalid"), "true");
        await date.fill("01/01/2000");
        await next.click();
        assert.match(await p.innerText("#visitError"), /later/);
        await p.click("#openCalendar");
        await p.click("#nextMonth");
        await p.locator("#visitDays button:enabled").first().click();
        assert.match(await date.inputValue(), /^\d{2}\/\d{2}\/\d{4}$/);
        assert.equal(await p.isVisible("#visitCalendar"), false);
        await date.fill("12312099");
        assert.equal(await date.inputValue(), "12/31/2099");
        await time.fill("14:30");
        await p.click("#clearTime");
        await next.click();
        assert.match(await p.innerText("#visitError"), /Choose a time/);
        await time.fill("14:30");
        await next.click();
        await p.waitForSelector("#notes:visible");
        await back.click();
        assert.equal(await date.inputValue(), "12/31/2099");
        assert.equal(await time.inputValue(), "14:30");
        assert.equal(await p.inputValue("#when"), "12/31/2099 14:30 ET");
        if (decision === "free") {
          await p.click('[data-time="14:00"]');
          assert.equal(await p.inputValue("#when"), "12/31/2099 14:00 ET");
          await p.click("#visitFlexible");
          await next.click();
          await p.waitForSelector("#notes:visible");
          await back.click();
          assert.equal(await p.inputValue("#when"), "Flexible");
          assert.equal(
            await p.getAttribute("#visitFlexible", "aria-pressed"),
            "true",
          );
        }
        assert.equal(
          await p.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          ),
          0,
        );
        await next.click();
        continue;
      }
      await p.locator("#" + id).fill(v);
      if (id === "notes") await p.locator("#requestForm [data-q-next]").click();
      else await p.locator("#" + id).press("Enter");
    }
    await p.locator("#requestSubmit").click();
    await p.waitForTimeout(700);
    console.log(
      await p.locator("#requestMsg").textContent(),
      await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    );
    assert((await p.getAttribute("#claimDraft", "href")).startsWith("mailto:"));
    assert(
      decodeURIComponent(await p.getAttribute("#claimDraft", "href")).includes(
        await p.inputValue("#when"),
      ),
    );
    assert(await p.isVisible("#claimReceipt"));
    assert.match(await p.innerText("#receiptTime"), /Flexible|Eastern/);
    await p.click("#claimReceipt button");
    if (decision === "site") {
      assert.equal(posts[0][1].answers.route, "site");
      await locked(3);
      assert.match(await p.textContent("#claimReceipt"), /\$97/);
      assert.equal(await p.isVisible("#demo"), false);
      await p.close();
      console.log("Website and Spotlight without a tier passed");
      continue;
    }
    await locked(3);
    assert.equal(await p.inputValue("#demoWorkspace"), "Test Company");
    assert.deepEqual(
      posts[0][1],
      JSON.parse(readFileSync("tests/website/claim.json", "utf8"), (k, v) =>
        k === "recommendation"
          ? undefined
          : k === "preferred" && decision === "plan"
            ? "12/31/2099 14:30 ET"
            : v,
      ),
    );
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      0,
    );
    if (decision === "free" && process.env.REVIEW_DIR)
      await p.screenshot({ path: process.env.REVIEW_DIR + "/v4-demo.png" });
    for (const sel of [
      "#demoBuildBtn",
      '[data-challenge-task="schedule"]',
      '[data-challenge-task="followup"]',
      ".task:not(.done)",
      '[data-challenge-task="lead"]',
      ".lead button",
      '[data-challenge-task="draft"]',
      ".draft button",
      decision === "free" ? "#confirmSpotlightBtn" : "#choosePlanBtn",
    ]) {
      if (sel === ".draft button") await locked(3);
      if (sel === "#choosePlanBtn" || sel === "#confirmSpotlightBtn") {
        assert.equal(await p.locator("#setJump option:disabled").count(), 1);
        assert.match(
          await p.innerText("#rankPrice"),
          /^No setup fee · \$247\/mo/,
        );
        assert.equal(
          await p.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          ),
          0,
        );
      }
      await p.locator(sel).first().click();
      await p.waitForTimeout(320);
    }
    if (decision === "plan") {
      for (const [key, pair] of Object.entries(fees)) {
        assert.equal(
          await p.textContent('[data-tier="' + key + '"] .tier-price'),
          (key === "launch"
            ? "No setup fee"
            : "$" + pair[0].toLocaleString("en-US") + " setup") + " · $247/mo",
        );
      }
      assert.equal(await p.locator("[data-tier]").count(), 3);
      assert.equal(
        await p.locator('[data-tier="transfer"] a').getAttribute("href"),
        "http://127.0.0.1:3432/portal",
      );
      assert.match(
        await p.innerText("#rinseTerms"),
        /\$49.*\$243.*\$1,227.*\$3,337/,
      );
      await p.click('[data-tier="launch"] [data-choose]');
      await p.waitForSelector("#planEmail:visible");
      assert.match(
        decodeURIComponent(await p.getAttribute("#planEmail", "href")),
        /Website · No setup fee · \$247\/mo/,
      );
      await p.waitForTimeout(300);
    }
    assert.equal(await p.textContent("#rankName"), "Tier 1 · Website");
    assert.deepEqual(
      posts
        .slice(1)
        .filter((x) => x[1].profile)
        .map((x) => x[1].profile.stage),
      ["built", "ranked", decision],
    );
    assert.equal(new Set(posts.map((x) => x[0])).size, 1);
    if (decision === "free")
      assert.equal(await p.isVisible("#spotlightConfirmed"), true);
    else assert.match(await p.textContent("#setLabel"), /Choose your Tier/);
    await p.reload();
    await locked(4);
    assert.equal(await p.locator("body.os-unlocked").count(), 0);
    assert.deepEqual(errors, []);
    await p.close();
    console.log("Mobile demo passed", decision);
  }
} finally {
  await b.close();
}
