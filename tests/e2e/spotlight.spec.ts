import { question } from "./card-steps";
import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { assertLocalTestEnvironment } from "../integration/local-guard";
import { navigateWorkspace } from "./navigation";
const { url, key } = assertLocalTestEnvironment();
test("Spotlight uses live counts and templates remain editable drafts behind all approval gates", async ({
  page,
}, info) => {
  const run = randomUUID().slice(0, 8),
    email = `spotlight-${run}@example.test`,
    password = `Synthetic-only-${randomUUID()}!`,
    name = `Synthetic Spotlight ${run}`;
  await page.goto("/signup");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page).toHaveURL(/onboarding$/);
  await page.getByLabel("Organization name").fill(`Spotlight fixture ${run}`);
  await page
    .getByRole("button", { name: "Create organization", exact: true })
    .click();
  await page.getByRole("link", { name: "Set up later", exact: true }).click();
  await expect(page).toHaveURL(/dashboard$/);
  const queue = page.getByLabel("Spotlight queue", { exact: true });
  const qualified = queue.getByRole("heading", { name: /^Qualified stage ·/ });
  await expect(qualified).toContainText("Qualified stage · 0 total");
  await expect(queue).toContainText("None recorded on open leads.");
  await page.getByRole("link", { name: "New business", exact: true }).click();
  await page.getByLabel("Business name", { exact: true }).fill(name);
  await question(page, 2);
  await page.getByLabel("Industry", { exact: true }).fill("Bakery");
  await question(page, 3);
  await page.getByLabel("Location", { exact: true }).fill("Corry PA");
  await question(page, 12);
  await page
    .getByRole("button", { name: "Add to pipeline", exact: true })
    .click();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  const lead = page.url().split("/").at(-1)!;
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  expect(
    (await db.auth.signInWithPassword({ email, password })).error,
  ).toBeNull();
  const savedLead = await db
    .from("leads")
    .select("organization_id")
    .eq("id", lead)
    .single();
  expect(savedLead.error).toBeNull();
  const org = savedLead.data!.organization_id;
  expect(
    (
      await db
        .from("leads")
        .update({ status: "Qualified", next_follow_up: "2040-01-02" })
        .eq("id", lead)
    ).error,
  ).toBeNull();
  await page.goto("/dashboard");
  await expect(qualified).toContainText("Qualified stage · 1 total");
  await expect(queue.getByRole("link", { name, exact: true })).toHaveCount(1);
  await expect(queue).toContainText("2040-01-02");
  await navigateWorkspace(page, "Grow");
  await expect(
    page.getByRole("heading", { name: "Start with a Spotlight.", exact: true }),
  ).toBeVisible();
  const workflow = page.getByRole("list", { name: "Spotlight workflow" });
  expect(
    await workflow
      .getByRole("link")
      .evaluateAll((links) => links.map((l) => l.getAttribute("href"))),
  ).toEqual([
    "/dashboard/research",
    "/dashboard/outreach",
    "/dashboard/schedule",
    "/dashboard/studio",
    "/dashboard/audits",
  ]);
  await expect(
    workflow.getByRole("link", { name: /Studio/ }).locator(".tabular-nums"),
  ).toHaveText("0");
  await page
    .getByText("Spotlight packages after delivery", { exact: true })
    .click();
  await expect(page.getByLabel("Spotlight reference material")).toContainText(
    "unlock your Tier Rank",
  );
  // Qualified leads count on the dashboard but are outside the research queue.
  const researchLead = await db
    .from("leads")
    .update({ status: "Researching" })
    .eq("id", lead)
    .select("id")
    .single();
  expect(researchLead.error).toBeNull();
  await workflow.getByRole("link", { name: /Research/ }).click();
  await expect(page).toHaveURL(/dashboard\/research$/);
  await page.getByRole("link", { name: "Outreach draft", exact: true }).click();
  await expect(page).toHaveURL(`/dashboard/outreach/${lead}`);
  const original = await page
    .getByLabel("Personalized email draft", { exact: true })
    .inputValue();
  await page
    .getByRole("combobox", { name: "Outreach steps" })
    .selectOption("1");
  await page
    .getByLabel("Use a template", { exact: true })
    .selectOption("spotlight-invite-email");
  await page
    .getByRole("button", { name: "Copy into email draft", exact: true })
    .click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Choose a verified" }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Personalized email draft", { exact: true }),
  ).toHaveValue(original);
  await page.getByRole("link", { name: /03 · Delivery/ }).click();
  await expect(page.locator("#email-send-blockers")).toBeVisible();
  await expect(page.locator("#email-send-blockers")).toContainText(
    "Your sender name has not been saved.",
  );
  await expect(page.locator("#email-send-blockers")).toContainText(
    "Your business postal address has not been saved.",
  );
  await expect(page.locator("#email-send-blockers")).toContainText(
    "current Growth Review is awaiting owner approval",
  );
  await page.goto(`/dashboard/research/${lead}`);
  await page
    .getByLabel("Digital Presence observation", { exact: true })
    .fill("The synthetic service page lists custom cake enquiries.");
  await page
    .getByLabel("Digital Presence source URL", { exact: true })
    .fill("https://example.test/synthetic-bakery");
  await page
    .getByLabel("Digital Presence verification", { exact: true })
    .selectOption("verified");
  await page
    .getByLabel("Digital Presence confidence", { exact: true })
    .selectOption("medium");
  await page
    .getByLabel("Digital Presence last researched", { exact: true })
    .fill("2026-12-11");
  await page
    .getByRole("button", { name: "Save Growth Review", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Review saved." }),
  ).toBeVisible();
  // Do not approve the review: copying a template must not grant approval.
  await page.goto(`/dashboard/outreach/${lead}`);
  await page
    .getByRole("combobox", { name: "Outreach steps" })
    .selectOption("1");
  await page
    .getByLabel("Use a template", { exact: true })
    .selectOption("spotlight-invite-email");
  await page
    .getByLabel("Verified observation for this template", { exact: true })
    .selectOption({
      label: "The synthetic service page lists custom cake enquiries.",
    });
  const draftBeforeInsertion = (
    await db
      .from("outreach_drafts")
      .select("email_draft")
      .eq("lead_id", lead)
      .single()
  ).data?.email_draft;
  await page
    .getByRole("button", { name: "Use saved business name", exact: true })
    .click();
  await expect(
    page.getByLabel("Template business name", { exact: true }),
  ).toHaveValue(name);
  const templateName = page.getByLabel("Template business name", {
    exact: true,
  });
  // Composition-confirmation keys belong to the native input method, not form submission.
  for (const options of [{ isComposing: true }, { keyCode: 229 }]) {
    expect(
      await templateName.evaluate((input, extra) => {
        const event = new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
          ...extra,
        });
        input.dispatchEvent(event);
        return event.defaultPrevented;
      }, options),
    ).toBe(false);
  }
  await templateName.press("Enter");
  await expect(
    page.getByRole("status").filter({ hasText: "Preparation saved as draft" }),
  ).toHaveCount(0);
  await page
    .getByLabel("Template specific idea", { exact: true })
    .fill("Decorating a seasonal cake");
  await page
    .getByRole("button", { name: "Copy into email draft", exact: true })
    .click();
  const body = page.getByLabel("Personalized email draft", { exact: true });
  await expect(body).toBeFocused();
  await expect(
    page.getByLabel("Template specific idea", { exact: true }),
  ).toBeHidden();
  await expect(body).toHaveValue(/custom cake enquiries/);
  await expect(body).toHaveValue(/\{\{sender_email\}\}/);
  expect(
    (
      await db
        .from("outreach_drafts")
        .select("email_draft")
        .eq("lead_id", lead)
        .single()
    ).data?.email_draft,
  ).toBe(draftBeforeInsertion);
  await body.fill(
    (await body.inputValue())
      .replace("{{sender_email}}", email)
      .replace("{{postal_address}}", "123 Example St, Corry, PA 16407") +
      "\nOperator correction: synthetic draft only.",
  );
  await question(page, 3, "Question");
  await page
    .getByLabel("Call opening script", { exact: true })
    .fill(
      "Synthetic call opening for this business. This is preparation only; no call was made.",
    );
  await question(page, 4, "Question");
  await page.getByLabel("Follow-up date", { exact: true }).fill("2040-01-02");
  await page
    .getByRole("button", { name: "Save draft preparation", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Preparation saved as draft" }),
  ).toBeVisible();
  await page.reload();
  await expect(body).toHaveValue(/Operator correction/);
  expect(
    (
      await db
        .from("outreach_drafts")
        .select("status,email_draft")
        .eq("lead_id", lead)
        .single()
    ).data,
  ).toMatchObject({ status: "draft" });
  expect(
    (
      await db
        .from("growth_reviews")
        .select("approved_at")
        .eq("lead_id", lead)
        .single()
    ).data?.approved_at,
  ).toBeNull();
  await expect(page.locator("#email-send-blockers")).toContainText(
    "current Growth Review is awaiting owner approval",
  );
  const approval = page.getByRole("checkbox", {
    name: /I reviewed the recipient/,
  });
  if (await approval.count()) await expect(approval).not.toBeChecked();
  expect(
    (await db.from("leads").update({ status: "Suppressed" }).eq("id", lead))
      .error,
  ).toBeNull();
  await page.reload();
  await expect(page.locator("#email-send-blockers")).toContainText(
    "closed or suppressed",
  );
  const delivery = await db.rpc("acquisition_state", { org });
  expect(delivery.error).toBeNull();
  await expect(page.locator("[data-startup-splash]")).toBeHidden();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
  await page.screenshot({
    path: info.outputPath("spotlight-draft-gates.png"),
    fullPage: true,
  });
  await navigateWorkspace(page, "Calls & meetings");
  await expect(
    page.getByRole("heading", {
      name: "Schedule",
      exact: true,
    }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});
