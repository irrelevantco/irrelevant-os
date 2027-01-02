import { test, expect } from "@playwright/test";
import { openAgentComposer, openWorkspaceAccount } from "./navigation";
import { randomUUID } from "node:crypto";
import { assertLocalTestEnvironment } from "../integration/local-guard";
assertLocalTestEnvironment();

test("hosted setup explains model availability, exports a safe PC connection and preserves company memory", async ({
  page,
  browser,
}, info) => {
  const run = randomUUID().slice(0, 8),
    email = `setup-${run}@example.test`;
  await page.route("**/api/assistant", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const response = await route.fetch();
    const data = await response.json();
    if (data.capabilities)
      data.capabilities = {
        ...data.capabilities,
        desktop: false,
        chatgpt: false,
        local: false,
        paid: false,
      };
    await route.fulfill({ response, json: data });
  });
  await page.goto("/signup");
  await page.getByLabel("Email address").fill(email);
  await page
    .getByLabel("Password", { exact: true })
    .fill(`Synthetic-${randomUUID()}!`);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page).toHaveURL(/onboarding$/);
  await page.getByLabel("Organization name").fill(`Synthetic setup ${run}`);
  await page
    .getByRole("button", { name: "Create organization", exact: true })
    .click();
  await page.getByRole("link", { name: "Set up later", exact: true }).click();
  await expect(page).toHaveURL(/dashboard$/);
  await expect(
    page.getByRole("link", { name: "Open Studio", exact: true }),
  ).toBeVisible();
  await openAgentComposer(page);
  await page
    .getByRole("button", { name: "Agent settings", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "iR Agent settings",
    exact: true,
  });
  await dialog.getByLabel("Response provider").selectOption("chatgpt");
  await expect(
    dialog.getByRole("region", { name: "Connection setup needed" }),
  ).toContainText("This selection needs a PC connection");
  await expect(
    dialog.getByRole("link", { name: "Download my desktop connection" }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Save agent settings" }),
  ).toBeDisabled();
  await expect(
    dialog.getByRole("button", { name: "Continue with ChatGPT", exact: true }),
  ).toHaveCount(0);
  await dialog.getByLabel("Response provider").selectOption("openai");
  await expect(dialog).toContainText("Separate API billing is disabled");
  await dialog
    .getByRole("button", { name: "Use workspace guide for now" })
    .click();
  await dialog.getByRole("button", { name: "Save agent settings" }).click();
  await expect(dialog).toBeHidden();
  await page
    .getByRole("button", { name: "Agent settings", exact: true })
    .click();
  await dialog.getByRole("button", { name: "memory", exact: true }).click();
  await dialog.getByRole("button", { name: "Use selected starter" }).click();
  const note = dialog.getByLabel("What should this workspace remember?");
  expect((await note.inputValue()).length).toBeLessThanOrEqual(1000);
  await expect(note).toHaveValue(/^Company direction:/);
  await dialog
    .getByRole("button", { name: "Save memory", exact: true })
    .click();
  await expect(
    dialog.getByRole("list", { name: "Saved workspace memories" }),
  ).toContainText("Company direction:");
  await page.reload();
  const state = await (await page.request.get("/api/assistant")).json();
  expect(state.memories).toHaveLength(1);
  expect(state.settings.provider).toBe("workspace");
  expect(state.memories[0].body).toContain("goals, not results");
  const connection = await page.request.get("/api/desktop/connection");
  expect(connection.status()).toBe(200);
  expect(connection.headers()["cache-control"]).toContain("no-store");
  const file = await connection.json();
  expect(Object.keys(file.connection).sort()).toEqual([
    "mode",
    "operatorEmail",
    "publishableKey",
    "supabaseUrl",
  ]);
  expect(file.connection.operatorEmail).toBe(email);
  const anonymous = await browser.newContext();
  const denied = await anonymous.request.get(
    new URL("/api/desktop/connection", page.url()).href,
    { maxRedirects: 0 },
  );
  expect(denied.status()).toBe(307);
  await anonymous.close();
  await page.goto("/dashboard/studio");
  const walkthrough = page.locator("#studio-setup");
  await expect(
    walkthrough.getByText("Studio setup walkthrough", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Choose step", exact: true })
    .selectOption({ label: "First clip" });
  await expect(walkthrough).toContainText(
    "Upload footage you are authorized to use",
  );
  await page.screenshot({ path: info.outputPath("studio-setup.png") });
  await page.goto("/dashboard/settings#another-workspace");
  await page
    .getByLabel("Organization name", { exact: true })
    .last()
    .fill(`Synthetic creator capacity ${run}`);
  await page
    .getByLabel("New workspace experience", { exact: true })
    .selectOption("creator");
  await page
    .getByRole("button", { name: "Create organization", exact: true })
    .click();
  await page.getByRole("link", { name: "Set up later", exact: true }).click();
  await expect(page).toHaveURL(/dashboard\/creator$/);
  await expect(page.getByLabel("Current workspace experience")).toHaveText(
    "creator workspace",
  );
  const creator = await (await page.request.get("/api/assistant")).json();
  expect(creator.organization_id).not.toBe(state.organization_id);
  expect(creator.memories).toHaveLength(0);
  await openWorkspaceAccount(page);
  await page
    .getByRole("combobox", { name: "Active organization", exact: true })
    .selectOption(state.organization_id);
  await page.getByRole("button", { name: "Switch", exact: true }).click();
  await expect(page.getByLabel("Current workspace experience")).toHaveText(
    "business workspace",
  );
  const restored = await (await page.request.get("/api/assistant")).json();
  expect(restored.memories[0].body).toBe(state.memories[0].body);
});
