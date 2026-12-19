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
  const overview = page.getByRole("navigation", {
    name: "Workspace highlights",
  });
  await expect(
    page.getByRole("region", { name: "Pipeline metrics" }),
  ).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  const links = overview.getByRole("link");
  await links.first().focus();
  await page.keyboard.press("Tab");
  await expect(links.nth(1)).toBeFocused();
  await expect(
    overview.getByRole("link", { name: "Open Studio" }),
  ).toHaveAttribute("href", "/dashboard/studio");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await overview.getByRole("link", { name: "Open Playbook" }).click();
  await expect(page).toHaveURL(/dashboard\/playbook$/);
});
