import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { assertLocalTestEnvironment } from "../integration/local-guard";
import { navigateWorkspace } from "./navigation";
assertLocalTestEnvironment();
async function signup(page: Page, prefix: string) {
  const run = randomUUID().slice(0, 8);
  const email = `${prefix}-${run}@example.test`;
  await page.goto("/signup");
  await page.getByLabel("Email address").fill(email);
  await page
    .getByLabel("Password", { exact: true })
    .fill(`Synthetic-${randomUUID()}!`);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page).toHaveURL(/onboarding$/);
  return { run, email };
}
async function company(page: Page) {
  const f = await signup(page, "blueprint");
  await page
    .getByLabel("Organization name")
    .fill(`Synthetic blueprint ${f.run}`);
  await page
    .getByRole("button", { name: "Create organization", exact: true })
    .click();
  await expect(page).toHaveURL(/dashboard\/workspace\?setup=welcome$/);
  return f;
}
test("manufacturing setup, customization, real records and restore after reload", async ({
  page,
}, info) => {
  await company(page);
  await expect(
    page.getByRole("heading", { name: "Build your position.", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continue →", exact: true }).click();
  await expect(page.locator(".step-transition")).toHaveAttribute(
    "data-direction",
    "forward",
  );
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.locator(".step-transition")).toHaveAttribute(
    "data-direction",
    "backward",
  );
  await page.getByRole("button", { name: "Continue →", exact: true }).click();
  await page.getByRole("radio", { name: /Manufacturing/ }).check();
  await expect(page.locator(".setup-preview")).toContainText(
    "Production orders",
  );
  await expect(
    page.getByRole("checkbox", { name: "Plan production", exact: true }),
  ).toBeChecked();
  await page.getByRole("button", { name: "Continue →", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Connect Gmail" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continue →", exact: true }).click();
  await page
    .getByLabel("Company website (optional)")
    .fill("https://example.test/");
  await page
    .getByRole("button", { name: "Customize tabs and sections", exact: true })
    .click();
  const production = page.locator("details").filter({
    has: page.getByText("Original tool: Production orders", { exact: true }),
  });
  await production.locator("summary").click();
  await page
    .getByLabel("Display name for Production orders", { exact: true })
    .fill("Shop floor");
  await page
    .getByRole("button", { name: "Save my company workspace", exact: true })
    .click();
  await expect(
    page.getByText(
      "Company setup saved. Your navigation and starting workflows are ready.",
      { exact: true },
    ),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Open my workspace →", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Your work, in one place.",
      exact: true,
    }),
  ).toBeVisible();
  await navigateWorkspace(page, "Shop floor");
  await page
    .getByLabel("Work name", { exact: true })
    .fill("Synthetic assembly run");
  await page.getByLabel("Work center / line").fill("Line A");
  await page.getByLabel("Planned quantity").fill("12");
  await page.getByLabel("Planned date").fill("2026-12-20");
  await page.getByRole("button", { name: "Add record", exact: true }).click();
  await expect(page.getByText("Record saved.", { exact: true })).toBeVisible();
  await page.reload();
  await expect(
    page.getByText("Synthetic assembly run", { exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: `work/ui-blueprint-${info.project.name}.png`,
    fullPage: true,
  });
});
test("local service industries and private creative profile imports", async ({
  page,
}) => {
  await company(page);
  await page
    .getByRole("button", { name: "2. Business Type", exact: true })
    .click();
  await page.getByRole("radio", { name: /Service business/ }).check();
  await page.getByLabel("Your service industry").selectOption("beauty");
  await page
    .getByRole("button", { name: "4. Brand & Launch", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Save my company workspace", exact: true })
    .click();
  await expect(
    page.getByText(
      "Company setup saved. Your navigation and starting workflows are ready.",
      { exact: true },
    ),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Open my workspace →", exact: true })
    .click();
  await expect(page.getByText(/Salon \/ barber \/ beauty/)).toBeVisible();
  await page.goto("/dashboard/studio");
  await page
    .getByText("Creative reference library · CUT / Ronin", { exact: true })
    .click();
  await page
    .getByLabel("Creative reference JSON (up to 256 KB)")
    .setInputFiles({
      name: "profile.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          schema_version: 2,
          profile_id: "long",
          canvas: { aspect_ratio: "16:9", fps: 30 },
        }),
      ),
    });
  await expect(
    page.getByText("long creative profile", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Import reviewed reference", exact: true })
    .click();
  await expect(
    page.getByText(
      "Private creative reference imported. No model training or media import was performed.",
      { exact: true },
    ),
  ).toBeVisible();
  await page
    .getByLabel("New clip aspect-ratio profile")
    .selectOption({ label: "long creative profile · 16:9" });
  await page
    .getByRole("button", { name: "Use this profile", exact: true })
    .click();
  await expect(
    page.getByText(
      "New-clip aspect-ratio default saved. Existing clips retain their settings.",
      { exact: true },
    ),
  ).toBeVisible();
});
const sql = (text: string) => {
  const r = spawnSync(
    "docker",
    [
      "compose",
      "--env-file",
      "work/stack.env",
      "-f",
      "compose.phase1.yml",
      "exec",
      "-T",
      "db",
      "psql",
      "-v",
      "ON_ERROR_STOP=1",
      "-At",
      "-U",
      "postgres",
      "-d",
      "postgres",
    ],
    { input: text, encoding: "utf8" },
  );
  expect(r.status, r.stderr).toBe(0);
  return r.stdout.trim();
};
test("assigned operator approves a site; company startup requires website proof", async ({
  page,
  browser,
}, info) => {
  const operator = await signup(page, "admission-operator");
  sql(
    `insert into private.platform_operators(user_id) select id from auth.users where email='${operator.email}';update private.company_admission_config set enabled=true,verification_key=repeat('ab',32) where singleton;`,
  );
  try {
    await page.goto("/operator");
    await expect(
      page.getByRole("heading", {
        name: "Your companies. One entry.",
        exact: true,
      }),
    ).toBeVisible();
    const customer = `customer-${operator.run}@example.test`;
    await page
      .getByLabel("Company name", { exact: true })
      .fill("Synthetic customer");
    await page
      .getByLabel("Approved company domain")
      .fill(`company-${operator.run}.example.com`);
    await page.getByLabel("Company owner's account email").fill(customer);
    await page
      .getByRole("button", { name: "Approve company website", exact: true })
      .click();
    await expect(
      page.getByText(
        "Website approved for this account email. The company must confirm its email and prove website control before admission.",
        { exact: true },
      ),
    ).toBeVisible();
    const context = await browser.newContext({
      viewport:
        info.project.name === "mobile"
          ? { width: 393, height: 851 }
          : { width: 1280, height: 900 },
    });
    const client = await context.newPage();
    await client.goto("/signup");
    await client.getByLabel("Email address").fill(customer);
    await client
      .getByLabel("Password", { exact: true })
      .fill(`Synthetic-${randomUUID()}!`);
    await client
      .getByRole("button", { name: "Create account", exact: true })
      .click();
    await expect(
      client.getByRole("heading", {
        name: "Verify your company.",
        exact: true,
      }),
    ).toBeVisible();
    await expect(client.getByLabel("Organization name")).toHaveCount(0);
    await client
      .getByRole("button", {
        name: "Prepare website verification",
        exact: true,
      })
      .click();
    await expect(
      client.locator("p").filter({ hasText: /^DNS TXT record$/ }),
    ).toBeVisible();
    await expect(client.locator("pre").first()).toContainText("irrelevant-os=");
    await client.goto("/operator");
    await expect(
      client.getByRole("heading", {
        name: "Assigned operators only.",
        exact: true,
      }),
    ).toBeVisible();
    await context.close();
  } finally {
    sql(
      `update private.company_admission_config set enabled=false,verification_key=null where singleton;delete from private.platform_operators where user_id=(select id from auth.users where email='${operator.email}');`,
    );
  }
});
