import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { assertLocalTestEnvironment } from "../integration/local-guard";
assertLocalTestEnvironment();

test("Overview links stay accessible with keys and reduced motion", async ({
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
  const overview = page.getByRole("group", {
    name: "Workspace highlights",
  });
  await expect(
    page.getByRole("region", { name: "Pipeline metrics" }),
  ).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  const links = overview.getByRole("button");
  await links.first().focus();
  await page.keyboard.press("Tab");
  await expect(links.nth(1)).toBeFocused();
  const action = page.locator(".ir-metric a");
  const y = (await action.boundingBox())!.y;
  await overview.getByRole("button", { name: "Content" }).click();
  await expect(
    page.getByRole("link", { name: "Open Studio", exact: true }).first(),
  ).toHaveAttribute("href", "/dashboard/studio");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await overview.getByRole("button", { name: "Drafts" }).click();
  await expect(action).toHaveText("Open Playbook");
  expect((await action.boundingBox())!.y).toBeCloseTo(y, 0);
  await action.click();
  await expect(page).toHaveURL(/dashboard\/playbook$/);
});
