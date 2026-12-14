import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { assertLocalTestEnvironment } from "../integration/local-guard";
import { navigateWorkspace, openWorkspaceAccount } from "./navigation";
assertLocalTestEnvironment();
test("one identity switches experiences while creator drafts stay private and exportable", async ({
  page,
}, info) => {
  const run = randomUUID().slice(0, 8),
    workspace = `Synthetic creator ${run}`;
  await page.goto("/signup");
  await page.getByLabel("Email address").fill(`creator-ui-${run}@example.test`);
  await page
    .getByLabel("Password", { exact: true })
    .fill(`Synthetic-${randomUUID()}!`);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page).toHaveURL(/onboarding$/);
  await page.getByLabel("Organization name", { exact: true }).fill(workspace);
  await page
    .getByLabel("New workspace experience", { exact: true })
    .selectOption("creator");
  await page
    .getByRole("button", { name: "Create organization", exact: true })
    .click();
  await page.getByRole("link", { name: "Set up later", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/creator$/);
  await expect(page.getByLabel("Current workspace experience")).toHaveText(
    "creator workspace",
  );
  await page
    .getByLabel("Display name", { exact: true })
    .fill("N A R Y — synthetic pilot");
  await page
    .getByLabel("Professional bio", { exact: true })
    .fill(
      "Synthetic founder pilot. No client credits or earnings are asserted.",
    );
  await page
    .getByLabel("General region", { exact: true })
    .fill("NW Pennsylvania");
  await page
    .getByLabel("Professional skills and services", { exact: true })
    .fill("Video editing and authorized creative work");
  await page
    .getByLabel("Next professional milestone", { exact: true })
    .fill("Prepare one authorized portfolio example.");
  await page
    .getByLabel("Milestone progress (self-reported)", { exact: true })
    .selectOption("in_progress");
  await page
    .getByLabel("Monthly income goal (USD)", { exact: true })
    .fill("1000");
  await page
    .getByLabel("Authorized portfolio and social links", { exact: true })
    .fill("https://example.test/authorized-portfolio");
  await page
    .getByRole("button", { name: "Save private creator profile", exact: true })
    .click();
  await expect(page.getByText(/Saved revision 1\./)).toBeVisible();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Private creator profile saved" }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Milestone progress (self-reported)", { exact: true }),
  ).toHaveValue("in_progress");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page
      .getByRole("link", { name: "Export creator profile (JSON)", exact: true })
      .click(),
  ]);
  const data = JSON.parse(await readFile((await download.path())!, "utf8"));
  expect(data.schema_version).toBe(1);
  expect(data.profile.visibility).toBe("private");
  expect(data.profile.claims_status).toBe("self_reported");
  expect(data.profile.monthly_income_goal_cents).toBe(100000);
  expect(data).not.toHaveProperty("token");
  expect(data.profile).not.toHaveProperty("earnings");
  expect(data.workspace.name).toBe(workspace);
  await navigateWorkspace(page, "Creator profile");
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: info.outputPath("private-creator-foundation.png"),
    fullPage: true,
  });
  await navigateWorkspace(page, "Settings");
  await page
    .getByRole("navigation", { name: "Settings categories" })
    .getByRole("link", { name: "Workspace identity", exact: true })
    .click();
  await page
    .getByLabel("Workspace experience", { exact: true })
    .selectOption("business");
  await page
    .getByRole("checkbox", {
      name: /I understand this changes the workspace experience/,
    })
    .check();
  await page
    .getByRole("button", { name: "Save workspace experience", exact: true })
    .click();
  await expect(page.getByLabel("Current workspace experience")).toHaveText(
    "business workspace",
  );
  await page.goto("/dashboard/creator");
  await expect(
    page.getByRole("button", {
      name: "Save private creator profile",
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", {
      name: "Export creator profile (JSON)",
      exact: true,
    }),
  ).toBeVisible();
  const kept = await page.request.get("/dashboard/creator/export");
  expect(kept.headers()["cache-control"]).toContain("no-store");
  expect((await kept.json()).profile.display_name).toContain("N A R Y");
  await navigateWorkspace(page, "Settings");
  await page
    .getByRole("navigation", { name: "Settings categories" })
    .getByRole("link", { name: "Add a workspace", exact: true })
    .click();
  await page
    .getByLabel("Organization name", { exact: true })
    .last()
    .fill(`Synthetic agency ${run}`);
  await page
    .getByLabel("New workspace experience", { exact: true })
    .selectOption("agency");
  await page
    .getByRole("button", { name: "Create organization", exact: true })
    .click();
  await page.getByRole("link", { name: "Set up later", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByLabel("Current workspace experience")).toHaveText(
    "agency workspace",
  );
  const isolated = await page.request.get(
    `/dashboard/creator/export?organization_id=${data.workspace.id}`,
  );
  expect(isolated.status()).toBe(404);
  expect(await isolated.text()).not.toContain("N A R Y");
  await openWorkspaceAccount(page);
  await page
    .getByRole("combobox", { name: "Active organization", exact: true })
    .selectOption(data.workspace.id);
  await page.getByRole("button", { name: "Switch", exact: true }).click();
  await expect(page.getByLabel("Current workspace experience")).toHaveText(
    "business workspace",
  );
  const restored = await page.request.get("/dashboard/creator/export");
  expect((await restored.json()).profile.monthly_income_goal_cents).toBe(
    100000,
  );
});
