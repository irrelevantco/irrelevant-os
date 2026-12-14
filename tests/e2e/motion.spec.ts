import { openWorkspaceNavigation } from "./navigation";
import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { assertLocalTestEnvironment } from "../integration/local-guard";

assertLocalTestEnvironment();

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`login is usable before hydration with ${reducedMotion} motion`, async ({
    page,
  }, info) => {
    if (info.project.name === "mobile")
      await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion });
    let release!: () => void;
    const scripts = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(/\/_next\/static\/.*\.js(?:\?|$)/, async (route) => {
      await scripts;
      await route.continue();
    });
    try {
      await page.goto("/login", { waitUntil: "commit" });
      const splash = page.locator("[data-startup-splash]");
      await expect(
        page.getByRole("button", { name: "Continue with Google" }),
      ).toBeVisible();
      await expect(page.locator('img[src="/brand-ir.svg"]')).toHaveCount(1);
      await expect(splash).toHaveCount(0);
      await expect(page.getByText(/Initializing workspace/i)).toHaveCount(0);
      await page.screenshot({
        path: info.outputPath(`startup-${reducedMotion}.png`),
      });
      release();
      await expect(splash).toBeHidden();
      await page.getByLabel("Email address").fill("synthetic@example.test");
      for (const element of await page
        .locator(".auth-card :is(input:not([type=hidden]),button):visible")
        .all()) {
        expect((await element.boundingBox())!.height).toBeGreaterThanOrEqual(
          48,
        );
        expect(
          await element.evaluate((el) =>
            parseFloat(getComputedStyle(el).fontSize),
          ),
        ).toBeGreaterThanOrEqual(16);
      }
      await page.getByRole("button", { name: "Magic Link" }).click();
      const email = await page.getByLabel("Account email").boundingBox();
      const send = await page
        .getByRole("button", { name: "Email me a sign-in link" })
        .boundingBox();
      expect(email!.y + email!.height).toBeLessThanOrEqual(send!.y);
      await page.getByRole("button", { name: "Password", exact: true }).click();
      await expect(page.getByLabel("Email address")).toHaveValue(
        "synthetic@example.test",
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    } finally {
      release();
    }
  });
}

test("server-rendered sign-in remains usable without JavaScript", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto("/login");
    await expect(page.locator("[data-startup-splash]")).toBeHidden();
    await page.getByLabel("Email address").fill("synthetic@example.test");
    await expect(page.getByLabel("Email address")).toHaveValue(
      "synthetic@example.test",
    );
  } finally {
    await context.close();
  }
});

test("pending navigation follows real routing and the splash does not replay on tabs", async ({
  page,
}, info) => {
  const run = randomUUID().slice(0, 8);
  await page.goto("/signup");
  await page.getByLabel("Email address").fill(`motion-${run}@example.test`);
  await page
    .getByLabel("Password", { exact: true })
    .fill(`Local-only-${randomUUID()}!`);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page).toHaveURL(/onboarding$/);
  await page.getByLabel("Organization name").fill(`Synthetic motion ${run}`);
  await page
    .getByRole("button", { name: "Create organization", exact: true })
    .click();
  await page.getByRole("link", { name: "Set up later", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.locator("[data-startup-splash]")).toBeHidden();
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
  let release!: () => void;
  const destination = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/\/dashboard\/research(?:\?|$)/, async (route) => {
    await destination;
    await route.continue();
  });
  await openWorkspaceNavigation(page);
  const link = page
    .getByRole("navigation", { name: "Workspace navigation" })
    .getByRole("link", { name: "Research", exact: true });
  try {
    if (!(await link.isVisible()))
      await page
        .getByRole("navigation", { name: "Workspace navigation", exact: true })
        .getByText("All tools", { exact: true })
        .click();
    await link.click();
    await expect(link.locator("[data-pending]")).toHaveAttribute(
      "data-pending",
      "true",
    );
    await expect(link.getByRole("status")).toHaveText("Opening Research…");
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      ),
    ).toBe(true);
    await expect(page.locator("[data-startup-splash]")).toBeHidden();
    release();
    await expect(page).toHaveURL(/\/dashboard\/research$/);
    await openWorkspaceNavigation(page);
    if (!(await link.isVisible()))
      await page
        .getByRole("navigation", { name: "Workspace navigation", exact: true })
        .getByText("All tools", { exact: true })
        .click();
    await expect(link).toHaveAttribute("aria-current", "page");
    await expect(link.locator("[data-pending]")).toHaveAttribute(
      "data-pending",
      "false",
    );
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const menu = page.getByRole("dialog", { name: "Workspace menu" });
    if (await menu.isVisible())
      await menu
        .getByRole("button", {
          name: "Close workspace navigation",
          exact: true,
        })
        .click();
    await page.screenshot({
      path: info.outputPath("workspace-ready.png"),
      fullPage: true,
    });
  } finally {
    release();
  }
});

test("the first link click skips startup choreography without moving its target", async ({
  page,
}) => {
  const run = randomUUID().slice(0, 8);
  await page.goto("/signup");
  await page
    .getByLabel("Email address")
    .fill(`first-click-${run}@example.test`);
  await page
    .getByLabel("Password", { exact: true })
    .fill(`Synthetic-only-${randomUUID()}!`);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page).toHaveURL(/onboarding$/);
  await page
    .getByLabel("Organization name")
    .fill(`Synthetic first click ${run}`);
  await page
    .getByRole("button", { name: "Create organization", exact: true })
    .click();
  await page.getByRole("link", { name: "Set up later", exact: true }).click();
  await expect(page).toHaveURL(/dashboard$/);
  // Text links are shorter targets than the large CTA. Repeated cold loads
  // exercise the hydration/first-tap path without a sleep or a forced click.
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.goto("/dashboard");
    await page.getByRole("link", { name: "All leads", exact: true }).click();
    await expect(page).toHaveURL(/dashboard\/leads$/);
  }
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "New business", exact: true }).click();
  await expect(page).toHaveURL(/dashboard\/leads\/new$/);
  await expect(page.getByLabel("Business name", { exact: true })).toBeVisible();
});
