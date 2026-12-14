import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { assertLocalTestEnvironment } from "../integration/local-guard";
assertLocalTestEnvironment();

test("Overview chapters navigate with keys, buttons and reduced motion", async ({
  page,
}, info) => {
  const run = randomUUID().slice(0, 8);
  await page.goto("/signup");
  await page.getByLabel("Email address").fill(`layout-${run}@example.test`);
  await page
    .getByLabel("Password", { exact: true })
    .fill(`Synthetic-only-${run}!`);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page).toHaveURL(/onboarding$/);
  await page.getByLabel("Organization name").fill(`Synthetic layout ${run}`);
  await page
    .getByRole("button", { name: "Create organization", exact: true })
    .click();
  await page.getByRole("link", { name: "Set up later", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 390, height: 844 });
  const overview = page.getByLabel("Workspace highlights");
  await expect(overview.getByRole("tabpanel")).toContainText(
    "Businesses in your pipeline",
  );
  await expect(overview.getByRole("link")).toBeInViewport({ ratio: 1 });
  await overview.getByRole("link").click({ trial: true });
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => {})),
    ),
  );
  await page.screenshot({
    path: "work/overview-" + info.project.name + ".png",
  });
  await overview.getByRole("tab", { name: "Leads" }).press("ArrowRight");
  await expect(overview.getByRole("tabpanel")).toContainText(
    "Leads ready for outreach",
  );
  await overview.getByRole("button", { name: "Next highlight" }).click();
  await expect(overview.getByRole("tabpanel")).toContainText("Follow-ups due");
  if (info.project.name === "mobile") {
    const panel = overview.getByRole("tabpanel");
    await panel.dispatchEvent("touchstart", {
      touches: [{ identifier: 0, clientX: 270, clientY: 400 }],
    });
    await panel.dispatchEvent("touchend", {
      changedTouches: [{ identifier: 0, clientX: 100, clientY: 400 }],
    });
    await expect(panel).toContainText("Synced Studio projects");
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await overview.getByRole("tab", { name: "Content" }).click();
  await expect(overview.locator(".recap-light")).toHaveCSS(
    "animation-name",
    "none",
  );
  await expect(overview.getByRole("link")).toHaveAttribute(
    "href",
    "/dashboard/studio",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.reload();
  await expect(overview.getByRole("tab", { name: "Content" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});
