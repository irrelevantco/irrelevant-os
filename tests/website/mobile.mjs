import { fees, filmAddon } from "../../src/lib/website/intake.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  for (const decision of ["free", "plan"]) {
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
              ? { tier: "launch", fees, filmAddon }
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
    await locked(3);
    await p.goto("http://127.0.0.1:3431/?test#build");
    assert.equal(
      await p.locator(".topbar-in a").last().getAttribute("href"),
      "http://127.0.0.1:3432/portal",
    );
    assert.equal(await p.locator("body.os-unlocked").count(), 0);
    if (decision === "free" && process.env.REVIEW_DIR)
      await p.screenshot({ path: process.env.REVIEW_DIR + "/v4-build.png" });
    for (let i of [0, 0, 1, 0]) {
      await p.locator("#flowStage .choice-card").nth(i).click();
      await p.locator("#flowStage .wide-cta").click();
      if (
        (await p.locator("#flowStage .wide-cta").count()) &&
        !(await p.locator("#flowStage .choice-card").count())
      )
        await p.locator("#flowStage .wide-cta").click();
    }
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
      when: "Friday",
      notes: "Synthetic only",
    })) {
      await p.waitForTimeout(410);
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
    await locked(2);
    assert.equal(await p.inputValue("#demoWorkspace"), "Test Company");
    assert.deepEqual(
      posts[0][1],
      JSON.parse(readFileSync("tests/website/claim.json", "utf8"), (k, v) =>
        k === "recommendation" ? undefined : v,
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
      if (sel === ".draft button") await locked(2);
      if (sel === "#choosePlanBtn" || sel === "#confirmSpotlightBtn") {
        assert.equal(await p.locator("#setJump option:disabled").count(), 0);
        assert.match(await p.innerText("#rankPrice"), /^\$494 \+ \$247\/mo/);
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
          "$" +
            pair[0].toLocaleString("en-US") +
            " + $" +
            pair[1].toLocaleString("en-US") +
            "/mo",
        );
      }
      assert.equal(await p.locator("[data-tier]").count(), 3);
      assert.equal(
        await p.locator('[data-tier="transfer"] a').getAttribute("href"),
        "http://127.0.0.1:3432/portal",
      );
      const film = p.locator('[data-tier="launch"] [data-film]');
      await film.check();
      assert.equal(
        await p.textContent('[data-tier="launch"] .tier-price'),
        "$737 + $247/mo",
      );
      assert.equal(await p.locator("#rankFilm input").isChecked(), true);
      await film.uncheck();
      assert.match(await p.textContent("#rankPrice"), /^\$494 /);
      await film.check();
      await p.click('[data-tier="launch"] [data-choose]');
      await p.waitForSelector("#planEmail:visible");
      assert.match(
        decodeURIComponent(await p.getAttribute("#planEmail", "href")),
        /Website \+ Film · \$737 \+ \$247\/mo/,
      );
      await p.waitForTimeout(300);
    }
    assert.equal(
      await p.textContent("#rankName"),
      decision === "plan" ? "Tier 1 · Website + Film" : "Tier 1 · Website",
    );
    assert.deepEqual(
      posts.slice(1).map((x) => x[1].profile.stage),
      ["built", "ranked", decision],
    );
    assert.equal(new Set(posts.map((x) => x[0])).size, 1);
    if (decision === "free")
      assert.equal(await p.isVisible("#spotlightConfirmed"), true);
    else assert.match(await p.textContent("#setLabel"), /Choose your Tier/);
    await p.reload();
    await locked(3);
    assert.equal(await p.locator("body.os-unlocked").count(), 0);
    assert.deepEqual(errors, []);
    await p.close();
    console.log("Mobile demo passed", decision);
  }
} finally {
  await b.close();
}
