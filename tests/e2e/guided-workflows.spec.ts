import { question } from "./card-steps";
import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { assertLocalTestEnvironment } from "../integration/local-guard";
import { navigateWorkspace } from "./navigation";
assertLocalTestEnvironment();
async function setup(page: import("@playwright/test").Page) {
  const run = randomUUID().slice(0, 8);
  await page.goto("/signup");
  await page.getByLabel("Email address").fill(`guided-${run}@example.test`);
  await page
    .getByLabel("Password", { exact: true })
    .fill(`Synthetic-${randomUUID()}!`);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page).toHaveURL(/onboarding$/);
  await page.getByLabel("Organization name").fill(`Synthetic guided ${run}`);
  await page
    .getByRole("button", { name: "Create organization", exact: true })
    .click();
  await page.getByRole("link", { name: "Set up later", exact: true }).click();
  await expect(page).toHaveURL(/dashboard$/);
  return run;
}
test("guided branches preserve the selected prospect, approvals and return paths", async ({
  page,
}, info) => {
  const run = await setup(page);
  await navigateWorkspace(page, "Workflows");
  await expect(
    page.getByRole("link", { name: /steps · Start here/ }),
  ).toHaveCount(4);
  await page.getByRole("link", { name: /Leads.*steps/ }).click();
  await expect(
    page
      .getByRole("list", { name: "Grow the business steps" })
      .getByRole("link"),
  ).toHaveCount(5);
  await page.getByRole("link", { name: /2 Research one business/ }).click();
  await expect(
    page.getByRole("navigation", { name: "Guided task path" }),
  ).toContainText("Step 2 of 5");
  await page.goto("/dashboard/leads/new");
  const business = `Synthetic guided bakery ${run}`;
  await page.getByLabel("Business name", { exact: true }).fill(business);
  await question(page, 2);
  await page.getByLabel("Industry", { exact: true }).fill("Bakery");
  await question(page, 3);
  await page.getByLabel("Location", { exact: true }).fill("Corry PA");
  await question(page, 12);
  await page
    .getByRole("button", { name: "Add to pipeline", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: business, exact: true }),
  ).toBeVisible();
  const lead = page.url().split("/").at(-1)!;
  const rail = page.getByRole("navigation", { name: "Guided task path" });
  await rail
    .getByRole("link", { name: /Next: Prepare an introduction/ })
    .click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/outreach/${lead}\\?`));
  await expect(
    page.getByRole("heading", { name: business, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: /I reviewed the recipient/ }),
  ).toHaveCount(0);
  await rail
    .getByRole("link", { name: /Next: Arrange a conversation/ })
    .click();
  await expect(
    page.getByLabel("Appointment prospect", { exact: true }),
  ).toHaveValue(lead);
  await expect(rail).toContainText("Step 4 of 5");
  await rail.getByRole("link", { name: "Previous step", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/outreach/${lead}\\?`));
  await expect(
    page.getByRole("heading", { name: business, exact: true }),
  ).toBeVisible();
  await page.goto("/dashboard/workflows?flow=company");
  await page
    .getByRole("list", { name: "Run the company steps" })
    .getByRole("link", { name: /2 Plan shifts/ })
    .click();
  await expect(rail).toContainText("Step 2 of 4");
  await rail
    .getByRole("link", { name: /Next: Prepare payroll records/ })
    .click();
  await expect(rail).toContainText("Step 3 of 4");
  await expect(
    page.getByRole("heading", { name: "Payroll preparation", exact: true }),
  ).toBeVisible();
  await page.goto("/dashboard/settings");
  const categories = page.getByRole("navigation", {
    name: "Settings categories",
  });
  await expect(categories.getByRole("link")).toHaveCount(5);
  await categories
    .getByRole("link", { name: "Workspace identity", exact: true })
    .click();
  await expect(
    page.getByLabel("Workspace experience", { exact: true }),
  ).toBeVisible();
  await categories
    .getByRole("link", { name: "Add a workspace", exact: true })
    .click();
  await expect(
    page.getByLabel("New workspace experience", { exact: true }),
  ).toBeVisible();
  await categories
    .getByRole("link", { name: "PC & models", exact: true })
    .click();
  await page
    .getByRole("link", {
      name: "Open iR Agent settings and memory",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("dialog", { name: "iR Agent settings", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("dialog", { name: "iR Agent settings", exact: true })
    .press("Escape");
  await page.goto("/dashboard/settings");
  await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: info.outputPath("guided-glass-settings.png") });
  await page
    .getByRole("navigation", { name: "Settings categories" })
    .getByRole("link", { name: "Add a workspace", exact: true })
    .click();
  await page
    .getByLabel("Organization name", { exact: true })
    .last()
    .fill(`Synthetic second workspace ${run}`);
  await page
    .getByRole("button", { name: "Create organization", exact: true })
    .click();
  await page.getByRole("link", { name: "Set up later", exact: true }).click();
  await expect(page).toHaveURL(/dashboard$/);
  await page.goto(`/dashboard/schedule?flow=growth&prospect=${lead}`);
  await expect(
    page
      .getByLabel("Appointment prospect", { exact: true })
      .locator(`option[value="${lead}"]`),
  ).toHaveCount(0);
  await expect(page.getByText(business, { exact: true })).toHaveCount(0);
});
test("Studio routing supports back/forward and groups tools without running a job", async ({
  page,
}) => {
  test.skip(
    process.env.IR_STUDIO_LOCAL !== "true",
    "Explicit loopback UI fixture required; no media worker is used.",
  );
  await setup(page);
  let writes = 0;
  await page.route("**/api/studio/engine/api/**", async (route) => {
    if (route.request().method() !== "GET") writes++;
    await route.fulfill({ json: [] });
  });
  await page.goto("/dashboard/studio?view=projects");
  const editor = page.getByRole("region", {
    name: "iRRELEVANT Studio editor",
    exact: true,
  });
  await expect(editor).toBeVisible();
  await editor
    .getByRole("navigation", { name: "Production tools" })
    .getByRole("button", { name: "Tools", exact: true })
    .click();
  await expect(page).toHaveURL(/view=tools/);
  const groups = editor.getByRole("group", { name: "Production tool groups" });
  await expect(groups.getByRole("button")).toHaveCount(4);
  await groups.getByRole("button", { name: "Audio", exact: true }).click();
  await expect(
    editor.getByRole("button", { name: /^Audio Studio/ }),
  ).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/view=projects/);
  await expect(
    editor.getByRole("heading", { name: /One workspace/ }),
  ).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL(/view=tools/);
  await expect(
    editor.getByRole("button", { name: /^Audio Studio/ }),
  ).toBeVisible();
  expect(writes).toBe(0);
});

test("desktop setup distinguishes the hosted app from a client website", async ({
  page,
}) => {
  const marker = await page.request.get("/api/app-identity");
  expect(marker.status()).toBe(200);
  expect(Object.keys(await marker.json()).sort()).toEqual([
    "application",
    "dashboard",
    "protocol",
    "version",
  ]);
  const calls: { mode: string; appUrl: string }[] = [];
  await page.exposeFunction(
    "syntheticConnect",
    async (config: { mode: string; appUrl: string }) => {
      calls.push(config);
      return {
        error:
          "This address is not a recognized iRRELEVANT OS app. Enter the hosted OS address, not a company website or Framer page. Your previous connection is retained.",
      };
    },
  );
  await page.addInitScript(
    `window.irrelevantSetup = { connect: (config) => window.syntheticConnect(config), importEnvironment: async () => ({ cancelled: true }) };`,
  );
  // A bounded HTTP fixture works in browsers that intentionally disable file URLs.
  await page.route("**/__desktop-setup/*", async (route) => {
    const file = new URL(route.request().url()).pathname.split("/").at(-1)!;
    if (!["setup.html", "setup.js", "setup.css"].includes(file))
      return route.abort();
    const contentType = file.endsWith("html")
      ? "text/html"
      : file.endsWith("js")
        ? "application/javascript"
        : "text/css";
    await route.fulfill({
      contentType,
      body: await readFile(resolve("desktop", file)),
    });
  });
  await page.goto("/__desktop-setup/setup.html");
  await page.getByLabel("Connection", { exact: true }).selectOption("hosted");
  await page
    .getByRole("button", { name: "Use iRRELEVANT hosted app", exact: true })
    .click();
  await expect(
    page.getByLabel("Hosted app address", { exact: true }),
  ).toHaveValue("https://irrelevant-os-personal.onrender.com");
  expect(calls).toHaveLength(0);
  await page
    .getByLabel("Hosted app address", { exact: true })
    .fill("https://atyourrequestcleaning.online");
  await page
    .getByRole("button", { name: "Open my workspace", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "not a company website or Framer page",
  );
  await expect(
    page.getByRole("button", { name: "Open my workspace", exact: true }),
  ).toBeEnabled();
  expect(calls).toHaveLength(1);
});
