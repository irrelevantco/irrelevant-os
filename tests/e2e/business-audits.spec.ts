import { question } from "./card-steps";
import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { assertLocalTestEnvironment } from "../integration/local-guard";
assertLocalTestEnvironment();
test("CRM business audit, private notes, approved PDF and authorized market feedback", async ({
  page,
}, info) => {
  const run = randomUUID().slice(0, 8),
    business = `Synthetic audit ${run}`;
  await page.goto("/signup");
  await page.getByLabel("Email address").fill(`audit-ui-${run}@example.test`);
  await page
    .getByLabel("Password", { exact: true })
    .fill(`Synthetic-only-${randomUUID()}!`);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page).toHaveURL(/onboarding$/);
  await page.getByLabel("Organization name").fill(`Synthetic command ${run}`);
  await page
    .getByRole("button", { name: "Create organization", exact: true })
    .click();
  await page.getByRole("link", { name: "Set up later", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Command center", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "New business", exact: true }).click();
  await page.getByLabel("Business name", { exact: true }).fill(business);
  await question(page, 2);
  await page.getByLabel("Industry", { exact: true }).fill("Cleaning");
  await question(page, 3);
  await page.getByLabel("Location", { exact: true }).fill("Erie PA");
  await question(page, 12);
  await page
    .getByRole("button", { name: "Add to pipeline", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: business, exact: true }),
  ).toBeVisible();
  const leadUrl = page.url();
  await page.getByRole("link", { name: "Business audit", exact: true }).click();
  await page
    .getByRole("button", { name: "Create business audit", exact: true })
    .click();
  await expect(page).toHaveURL(/\/dashboard\/audits\/[a-f0-9-]+$/);
  const auditUrl = page.url();
  await page
    .getByLabel("Client-facing executive summary", { exact: true })
    .fill(
      "Owner interviews identify a concrete inquiry follow-up opportunity. Benefits remain estimates pending validation.",
    );
  await page
    .getByLabel("Private owner-interview notes", { exact: true })
    .fill("INTERNAL_ONLY_DO_NOT_EXPORT");
  await page
    .getByLabel("Revenue observation", { exact: true })
    .fill("The owner reports that new inquiries are reviewed weekly.");
  await page
    .getByLabel("Revenue recommendation", { exact: true })
    .fill("Create a daily inquiry review checklist and measure response time.");
  await page
    .getByLabel("Revenue evidence type", { exact: true })
    .selectOption("owner_interview");
  await page
    .getByLabel("Revenue evidence citation", { exact: true })
    .fill(
      "Owner interview on November 27, with permission to summarize this workflow.",
    );
  await page
    .getByLabel("Revenue verification", { exact: true })
    .selectOption("verified");
  await page
    .getByLabel("Revenue confidence", { exact: true })
    .selectOption("high");
  await page
    .getByLabel("Revenue research date", { exact: true })
    .fill("2026-11-27");
  await page
    .getByLabel("Revenue health rating", { exact: true })
    .selectOption("2");
  await page
    .getByLabel("Revenue priority", { exact: true })
    .selectOption("high");
  await page
    .getByLabel("Revenue economic impact type", { exact: true })
    .selectOption("potential_revenue");
  await page
    .getByLabel("Revenue monthly impact low (USD)", { exact: true })
    .fill("100");
  await page
    .getByLabel("Revenue monthly impact high (USD)", { exact: true })
    .fill("200");
  await page
    .getByLabel("Revenue economic assumptions", { exact: true })
    .fill(
      "Illustrative estimate from owner-reported inquiry frequency; not a guarantee.",
    );
  await page
    .locator("details")
    .filter({ has: page.locator("summary", { hasText: "Expenses" }) })
    .locator("summary")
    .click();
  await page
    .getByLabel("Expenses observation", { exact: true })
    .fill("UNVERIFIED_PRIVATE_HYPOTHESIS");
  await page
    .getByLabel("Proposed monthly service fee (USD)", { exact: true })
    .fill("299");
  await page
    .getByRole("button", { name: "Save business audit", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Business audit saved" }),
  ).toBeVisible();
  await expect(page.getByText(/Insufficient verified coverage/)).toBeVisible();
  await page
    .getByRole("checkbox", { name: /I reviewed this saved audit/ })
    .check();
  await page
    .getByRole("button", { name: "Approve client report", exact: true })
    .click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Saved audit revision approved" }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Open approved client report", exact: true })
    .click();
  const reportUrl = page.url();
  await expect(page.locator(".business-audit-report")).toBeVisible();
  await expect(page.locator(".business-audit-report")).toContainText(
    "Not scored",
  );
  await expect(page.locator("body")).not.toContainText(
    "INTERNAL_ONLY_DO_NOT_EXPORT",
  );
  await expect(page.locator("body")).not.toContainText(
    "UNVERIFIED_PRIVATE_HYPOTHESIS",
  );
  await expect(page.locator(".business-audit-report")).toContainText("$299");
  const pdf = await page.pdf({
    path: info.outputPath("approved-client-audit.pdf"),
    format: "A4",
    printBackground: true,
  });
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  await page.goto(leadUrl);
  await expect(page.getByLabel("Pipeline status", { exact: true })).toHaveValue(
    "Discovered",
  );
  await page.goto(auditUrl);
  await page
    .getByRole("link", {
      name: "Record a business-reported problem",
      exact: true,
    })
    .click();
  await page
    .getByLabel("Business-reported problem", { exact: true })
    .fill("Owner reports missed inquiries during busy working days.");
  await page
    .getByLabel("Problem theme", { exact: true })
    .selectOption("missed_inquiries");
  await page
    .getByLabel("Interview or interaction evidence", { exact: true })
    .fill(
      "Owner reported the problem during a documented synthetic interview.",
    );
  await page
    .getByRole("checkbox", {
      name: /This problem was reported by the business/,
    })
    .check();
  await page
    .getByRole("button", { name: "Save reported problem", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Reported problem saved." }),
  ).toHaveText("Reported problem saved.");
  const painUrl = page.url();
  await page
    .getByRole("link", { name: "Market demand summary", exact: true })
    .click();
  await expect(
    page.getByText(/0 distinct businesses authorized inclusion/),
  ).toBeVisible();
  await page.goto(painUrl);
  await page
    .getByRole("checkbox", {
      name: /The business authorized including this problem/,
    })
    .check();
  await page
    .getByRole("button", { name: "Save reported problem", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Reported problem saved." }),
  ).toHaveText("Reported problem saved.");
  // The first-save confirmation is still visible while this update is pending.
  // Wait for the new persisted revision before navigating to the demand summary.
  await expect(
    page.getByText("Market validation / Revision 2", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Market demand summary", exact: true })
    .click();
  await expect(
    page.getByText(/1 distinct businesses authorized inclusion/),
  ).toBeVisible();
  await expect(page.getByRole("table")).toContainText("missed inquiries");
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: info.outputPath("market-demand.png"),
    fullPage: true,
  });
  await page.goto(auditUrl);
  await page
    .getByLabel("Client-facing executive summary", { exact: true })
    .fill("Updated scope needs approval again.");
  await page
    .getByRole("button", { name: "Save business audit", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Business audit saved" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", {
      name: "Open approved client report",
      exact: true,
    }),
  ).toHaveCount(0);
  await page.goto(reportUrl);
  await expect(page.locator(".business-audit-report")).toHaveCount(0);
});
