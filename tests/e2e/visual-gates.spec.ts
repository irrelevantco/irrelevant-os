import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { assertLocalTestEnvironment } from "../integration/local-guard";
import { createClient } from "@supabase/supabase-js";
const { url, key } = assertLocalTestEnvironment();
const sizes = [
  { width: 1440, height: 960 },
  { width: 390, height: 844 },
];
async function snapshot(page: Page, name: string) {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.screenshot({
    path: test.info().outputPath(name + ".png"),
    caret: "initial",
    animations: "disabled",
    style: "nextjs-portal{display:none!important}",
  });
}
async function signIn(page: Page, seed = false) {
  // A shared run ID lets a local production server allowlist the two fixtures.
  const run = process.env.VISUAL_GATE_RUN_ID || randomUUID();
  const email = `visual-${seed ? "queues" : "shell"}-${run}@example.test`,
    password = "Local-" + randomUUID() + "!";
  const db = createClient(url, key, { auth: { persistSession: false } });
  expect((await db.auth.signUp({ email, password })).error).toBeNull();
  const org = await db.rpc("create_organization", {
    organization_name: "Lake Erie Studio",
  });
  expect(org.error).toBeNull();
  if (seed)
    expect(
      (
        await db.rpc("create_prospect", {
          payload: {
            organization_id: org.data,
            name: "Synthetic Cleaning",
            industry: "Cleaning",
            location: "Erie PA",
            website: "https://cleaning.example.org",
            email: "test@example.test",
          },
        })
      ).error,
    ).toBeNull();
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Enter your workspace" }).click();
  await expect(page.locator(".recap")).toBeVisible();
}
test("V1 login hierarchy and header clearance", async ({ page }) => {
  test.setTimeout(200000);
  for (const size of sizes) {
    await page.setViewportSize(size);
    await page.goto("/login");
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    await expect(page.locator('img[src="/brand-ir.svg"]')).toHaveCount(1);
    await expect(page.locator("[data-startup-splash]")).toHaveCount(0);
    await expect(page.getByText(/initializing workspace/i)).toHaveCount(0);
    const hero = page.locator(".auth-copy .editorial");
    if (size.width === 390) await expect(hero).toBeHidden();
    else
      expect(
        await hero.evaluate((el) =>
          Math.round(
            el.getBoundingClientRect().height /
              parseFloat(getComputedStyle(el).lineHeight),
          ),
        ),
      ).toBe(2);
    await expect(page.locator(".auth-methods button").first()).toHaveText(
      /Continue with Google/,
    );
    await expect(page.locator(".auth-switch button")).toHaveText([
      "Password",
      "Magic Link",
    ]);
    await expect(page.locator(".auth-footer a")).toHaveText([
      "Create an account",
      "Operator portal",
    ]);
    await expect(page.locator(".auth-footer")).toBeInViewport({ ratio: 1 });
    await snapshot(page, "login-" + size.width);
    await page.getByRole("button", { name: "Magic Link" }).click();
    const box = await page.getByLabel("Account email").boundingBox(),
      send = await page
        .getByRole("button", { name: "Email me a sign-in link" })
        .boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(48);
    expect(send!.y).toBeGreaterThanOrEqual(box!.y + box!.height);
    expect(
      await page
        .locator(".magic-form label")
        .evaluate(
          (l) =>
            l.getBoundingClientRect().top + 16 <=
            l.querySelector("input")!.getBoundingClientRect().top,
        ),
    ).toBe(true);
    await snapshot(page, "magic-" + size.width);
  }
  await page.route("**/api/integrations/google/status", (r) =>
    r.fulfill({
      json: {
        state: "connected",
        sender_email: "hello.operations@lakeeriestudio.example.test",
      },
    }),
  );
  await signIn(page);
  for (const route of ["", "grow", "leads/new", "company", "workspace"]) {
    if (route) await page.goto("/dashboard/" + route);
    const header = page.locator(".shell-tools");
    await expect(header.locator(".shell-status").first()).toContainText(
      "hello.operations",
    );
    await expect(page.locator("main h1").first()).toBeVisible();
    for (const size of sizes) {
      await page.setViewportSize(size);
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      const box = await header.boundingBox(),
        title = await page.locator("main h1").first().boundingBox();
      expect(title!.y).toBeGreaterThanOrEqual(box!.y + box!.height + 16);
      const items = await header.evaluate((el) =>
        Array.from(
          el.querySelectorAll<HTMLElement>(
            ":scope > :is(.workspace-identity,.workspace-search,.mobile-search,.shell-status,[data-slot=button],button[aria-haspopup])",
          ),
        )
          .filter((e) => e.offsetWidth)
          .map((e) => ({
            left: e.getBoundingClientRect().left,
            right: e.getBoundingClientRect().right,
            y: e.getBoundingClientRect().top + e.offsetHeight / 2,
            height: e.offsetHeight,
            spill: e.scrollWidth - e.clientWidth,
          })),
      );
      expect(items.length).toBeGreaterThanOrEqual(5);
      for (const [i, item] of items.entries()) {
        expect(item.height).toBeGreaterThanOrEqual(48);
        expect(item.right).toBeLessThanOrEqual(size.width);
        expect(item.spill).toBeLessThanOrEqual(1);
        expect(Math.abs(item.y - items[0].y)).toBeLessThan(2);
        if (i) expect(item.left).toBeGreaterThanOrEqual(items[i - 1].right);
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await snapshot(
        page,
        (route.replace("/", "-") || "home") + "-" + size.width,
      );
    }
  }
  await page.getByRole("button", { name: "Open search" }).click();
  await expect(page.locator("#header-search input")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByTitle("Workspace and sign out").click();
  await expect(
    page.getByRole("button", { name: "Sign out", exact: true }),
  ).toBeVisible();
});

test("V2 depth, keyboard, dock and scroll surfaces", async ({ page }) => {
  test.setTimeout(180000);
  await signIn(page, true);
  const launch = page.locator(".ir-agent-launcher");
  for (const size of sizes) {
    await page.setViewportSize(size);
    await expect(page.locator(".surface-canvas")).toHaveCSS(
      "background-color",
      "rgb(13, 14, 13)",
    );
    await expect(page.locator("main")).toHaveCSS("padding-bottom", "96px");
    if (size.width === 390)
      await expect(page.locator(".recap-tabs")).toHaveCSS(
        "mask-image",
        /linear-gradient/,
      );
    await launch.click();
    const dock = page.locator(".ir-agent-popover");
    await expect(dock).toHaveCSS("background-color", "rgba(20, 22, 20, 0.84)");
    expect((await dock.boundingBox())!.height).toBeLessThanOrEqual(
      size.height * 0.7 + 1,
    );
    expect(
      (await page.getByLabel("Close quick Agent").boundingBox())!.height,
    ).toBeGreaterThanOrEqual(48);
    await snapshot(page, "dock-" + size.width);
    await page.keyboard.press("Escape");
    await expect(launch).toBeFocused();
    await expect(launch).toHaveCSS("outline-color", "rgb(217, 249, 157)");
    await expect(launch).toHaveCSS("outline-width", "2px");
    await launch.click();
    await page.mouse.click(2, 5);
    await expect(dock).toHaveCount(0);
    await expect(launch).toBeFocused();
  }
  for (const [route, selector] of [
    ["playbook", "#pb-panel-drafts"],
    ["playbook", "#pb-panel-calls"],
    ["replies", ".reply-grid > div:first-child"],
    ["replies?view=warm", ".warm-grid > div"],
    ["pipeline", ".edge-scroll"],
  ]) {
    if (selector === "#pb-panel-calls")
      await page.locator("[aria-controls=pb-panel-calls]").click();
    else await page.goto("/dashboard/" + route);
    const list = page.locator(selector).first();
    if (route === "pipeline" && (await list.isHidden()))
      await page.locator("details:has(.edge-scroll) summary").first().click();
    await expect(list).toBeVisible();
    for (const size of sizes) {
      await page.setViewportSize(size);
      await expect(list).toHaveCSS("mask-image", /linear-gradient/);
      await expect(list).toHaveCSS("overflow-y", "auto");
      expect(
        await list.evaluate(
          (el) => getComputedStyle(el, "::-webkit-scrollbar").width,
        ),
      ).toBe("6px");
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        route,
      ).toBe(true);
      const small = await page
        .locator(
          "main :is(button,a[href],input:not([type=checkbox],[type=radio]),summary,textarea,select):visible",
        )
        .evaluateAll((els) =>
          els
            .filter(
              (el) =>
                el.getBoundingClientRect().height < 47.9 ||
                parseFloat(getComputedStyle(el).fontSize) < 16,
            )
            .map((el) => el.outerHTML.slice(0, 100)),
        );
      expect(small, route).toEqual([]);
      if (route === "pipeline") {
        const industry = await list
          .getByText("Cleaning", { exact: true })
          .boundingBox();
        const location = await list
          .getByText("Erie PA", { exact: true })
          .boundingBox();
        expect(location!.y).toBeGreaterThanOrEqual(
          industry!.y + industry!.height,
        );
      }
      await list.scrollIntoViewIfNeeded();
      await snapshot(page, selector.split(" ")[0].slice(1) + "-" + size.width);
    }
  }
});

test("V3A shared walkthroughs, steps and responsive surfaces", async ({
  page,
}) => {
  test.setTimeout(420000);
  await signIn(page, true);
  const routes = [
    "",
    "playbook",
    "replies",
    "leads",
    "pipeline",
    "grow",
    "company",
    "workspace",
    "studio",
    "outreach",
    "connections",
    "leads/new",
    "settings",
    "workflows",
    "agents",
    "activity",
    "audits",
    "converter",
    "creator",
    "demand",
    "engine",
    "imports",
    "operations",
    "research",
    "schedule",
    "leads/trash",
    "agents/advanced",
    "agents/workflows",
  ];
  for (const route of routes)
    await test.step(route || "home", async () => {
      await page.goto("/dashboard" + (route ? "/" + route : ""));
      const hero = page.locator(".recap");
      await expect(hero).toBeVisible();
      const tabs = hero.getByRole("tab");
      const total = await tabs.count();
      expect(total).toBeGreaterThan(1);
      for (const size of sizes) {
        await page.setViewportSize(size);
        await page.evaluate(async () => {
          await document.fonts.ready;
          window.scrollTo(0, 0);
        });
        await expect(hero.locator(".recap-panel")).toBeVisible();
        await expect(hero.locator(".recap-tools span")).toHaveText(
          "iR / 01 of " + String(total).padStart(2, "0"),
        );
        await snapshot(
          page,
          (route.replaceAll("/", "-") || "home") + "-" + size.width,
        );
        expect
          .soft(
            await page.evaluate(
              () => document.documentElement.scrollWidth - innerWidth,
            ),
            route + size.width,
          )
          .toBeLessThanOrEqual(1);
        expect
          .soft(
            await hero
              .locator("button,a")
              .evaluateAll((items) =>
                items.every(
                  (el) =>
                    el.getBoundingClientRect().height >= 48 &&
                    parseFloat(getComputedStyle(el).fontSize) >= 16,
                ),
              ),
            route,
          )
          .toBe(true);
      }
      const panel = hero.locator(".recap-panel");
      const link = panel.getByRole("link");
      const href = await link.getAttribute("href");
      if (href?.startsWith("#"))
        await expect.soft(page.locator(href)).toHaveCount(1, { timeout: 1500 });
      if (route === "leads/new") {
        await link.click();
        await expect(
          page.getByLabel("Business name", { exact: true }),
        ).toBeFocused();
      }
      if (
        ![
          "",
          "playbook",
          "replies",
          "workspace",
          "studio",
          "pipeline",
          "grow",
        ].includes(route)
      )
        return;
      await hero.getByLabel("Next highlight").click();
      await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
      await expect(hero.locator(".step-transition")).toHaveAttribute(
        "data-direction",
        "forward",
      );
      if (route === "playbook")
        await expect(page.locator("#pb-panel-calls")).toBeVisible();
      if (route === "replies") await expect(page).toHaveURL(/view=unmatched/);
      await hero.getByLabel("Previous highlight").click();
      await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
      await expect(hero.locator(".step-transition")).toHaveAttribute(
        "data-direction",
        "backward",
      );
      await tabs.first().press("ArrowRight");
      await expect(tabs.nth(1)).toBeFocused();
      await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
      await tabs.first().click();
      await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
      await page.emulateMedia({ reducedMotion: "reduce" });
      await panel.dispatchEvent("touchstart", {
        touches: [{ identifier: 0, clientX: 285, clientY: 320 }],
      });
      await panel.dispatchEvent("touchend", {
        changedTouches: [{ identifier: 0, clientX: 60, clientY: 310 }],
      });
      await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
      await expect(hero.locator(".recap-light")).toHaveCSS(
        "animation-name",
        "none",
      );
      await expect(hero.locator(".step-transition")).toHaveCSS(
        "transform",
        "none",
      );
      await page.emulateMedia({ reducedMotion: "no-preference" });
      if (route === "pipeline") {
        await link.click();
        await expect(page.locator("#pipeline-stage-1")).toHaveJSProperty(
          "open",
          true,
        );
      }
    });
});
