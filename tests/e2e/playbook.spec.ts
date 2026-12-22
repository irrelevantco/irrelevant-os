import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { assertLocalTestEnvironment } from "../integration/local-guard";
import { PILLARS } from "../../src/lib/reviews";
import {
  approvedPayloadHash,
  nextBusinessDay,
} from "../../src/lib/acquisition/approval";
import { messageBody } from "../../src/lib/acquisition/contracts";
import { newYorkDay } from "../../src/lib/playbook/contracts";
const { url, key } = assertLocalTestEnvironment();
test("Playbook cards save inline, progress one by one, and provide large tap-to-call check-offs", async ({
  page,
}, info) => {
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 390, height: 844 });
  const run = randomUUID().slice(0, 8),
    email = `playbook-ui-${run}@example.test`,
    password = `Test-${randomUUID()}!`;
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  expect((await db.auth.signUp({ email, password })).error).toBeNull();
  const org = (
    await db.rpc("create_organization", {
      organization_name: `Playbook UI ${run}`,
    })
  ).data!;
  const identity = {
    sender_name: "Synthetic Operator",
    sender_email: "contact.irrelevantcollective@gmail.com",
    postal_address: "123 Fictional Test St",
  };
  expect(
    (
      await db.rpc("configure_agents", {
        org,
        config: {
          ...identity,
          paused: false,
          daily_job_limit: 100,
          explee_daily_credit_limit: 0,
        },
      })
    ).error,
  ).toBeNull();
  const points = PILLARS.map((pillar) => ({
    pillar,
    observation: `Synthetic ${pillar} audit point.`,
    recommendation: "Discuss what they need.",
    source_url: "https://example.org",
    verification_status: "unverified",
    confidence: "low",
    last_researched_date: newYorkDay(),
  }));
  for (let i = 0; i < 25; i++) {
    const lead = (
      await db.rpc("create_prospect", {
        payload: {
          organization_id: org,
          name: `Morning Business ${run} ${i}`,
          industry: "Cleaning",
          location: "Erie PA",
          website: `https://morning-${run}-${i}.example.org`,
          email: `operator-${run}-${i}@example.test`,
        },
      })
    ).data!;
    const review = (
      await db
        .from("growth_reviews")
        .select("revision")
        .eq("lead_id", lead)
        .single()
    ).data!;
    expect(
      (
        await db.rpc("save_growth_review", {
          org,
          lead,
          expected_revision: review.revision,
          points,
          offer: "Free 15-minute Spotlight after agreement",
        })
      ).error,
    ).toBeNull();
    expect(
      (
        await db.rpc("save_outreach_draft", {
          org,
          lead,
          email_body: `Hi, could we arrange a free 15-minute Spotlight visit for business ${i}?`,
          opening_script:
            "Ask permission and agree on a free fifteen-minute Spotlight visit.",
        })
      ).error,
    ).toBeNull();
  }
  const callLead = (
    await db.rpc("create_prospect", {
      payload: {
        organization_id: org,
        name: `Call Today ${run}`,
        industry: "Cleaning",
        location: "Erie PA",
        website: `https://call-${run}.example.org`,
        email: `call-${run}@example.test`,
        phone: "+1 (814) 555-0100",
      },
    })
  ).data!;
  expect(
    (
      await db
        .from("leads")
        .update({ status: "Outreach Sent", next_follow_up: newYorkDay() })
        .eq("id", callLead)
    ).error,
  ).toBeNull();
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Enter your workspace", exact: true })
    .click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto("/dashboard/playbook");
  await expect(page.getByRole("heading", { name: "Morning 25" })).toBeVisible();
  await expect(
    page.getByRole("status").filter({ hasText: "Card 1 of 25" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Skip", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Card 2 of 25" }),
  ).toBeVisible();
  const card = page.getByRole("article", { name: "Morning draft card" });
  const setup = page.locator('summary[aria-label="Sending setup"]');
  await setup.click();
  await expect(
    page.getByRole("region", { name: "Sending setup" }),
  ).toContainText("Gmail · Disconnected");
  await setup.click();
  const step = card.getByRole("combobox", { name: "Draft step" });
  await step.selectOption("4");
  const approve = card.getByRole("button", { name: "Approve & Send in Gmail" });
  await expect(approve).toBeDisabled();
  await expect(approve).toHaveCSS("background-color", "rgb(38, 41, 38)");
  await expect(card).toContainText("Approval locked");
  await step.selectOption("3");
  const oldBody = await card
    .getByRole("textbox", { name: "Email draft", exact: true })
    .inputValue();
  expect(oldBody).not.toContain("[Your name]");
  const oldSubject = await card
    .getByRole("textbox", { name: "Email subject", exact: true })
    .inputValue();
  await card
    .getByRole("textbox", { name: "Email subject", exact: true })
    .fill("Hello [Company]");
  await expect(
    card.getByRole("button", { name: "Save Edit", exact: true }),
  ).toBeDisabled();
  const currentName = await card
    .getByRole("heading", { level: 2 })
    .textContent();
  const business = (
    await db
      .from("businesses")
      .select("id,email")
      .eq("organization_id", org)
      .eq("name", currentName!)
      .single()
  ).data!;
  const lead = (
    await db.from("leads").select("id").eq("business_id", business.id).single()
  ).data!;
  const oldHash = approvedPayloadHash({
    organization_id: org,
    lead_id: lead.id,
    sender_email: identity.sender_email,
    to_email: business.email,
    subject: oldSubject,
    body: messageBody(oldBody, identity.sender_name, identity.postal_address),
  });
  await card
    .getByRole("textbox", { name: "Email subject", exact: true })
    .fill("Updated free Spotlight invitation");
  await card
    .getByRole("textbox", { name: "Email draft", exact: true })
    .fill(
      "Hello, would a free 15-minute Spotlight visit be useful? We will agree on permission and timing first.",
    );
  await page.getByRole("button", { name: "Previous card" }).click();
  await page.getByRole("button", { name: "Next card" }).click();
  await expect(card.getByLabel("Email subject")).toHaveValue(
    "Updated free Spotlight invitation",
  );
  await step.selectOption("4");
  await expect(
    card.getByRole("button", { name: "Approve & Send in Gmail" }),
  ).toBeDisabled();
  await card.getByRole("button", { name: "Save Edit", exact: true }).click();
  await expect(
    card
      .getByRole("status")
      .filter({ hasText: "Saved. Review the final message" }),
  ).toBeVisible();
  const saved = (
    await db
      .from("outreach_drafts")
      .select("email_subject,email_draft")
      .eq("lead_id", lead.id)
      .single()
  ).data!;
  expect(saved.email_subject).toBe("Updated free Spotlight invitation");
  const newHash = approvedPayloadHash({
    organization_id: org,
    lead_id: lead.id,
    sender_email: identity.sender_email,
    to_email: business.email,
    subject: saved.email_subject,
    body: messageBody(
      saved.email_draft,
      identity.sender_name,
      identity.postal_address,
    ),
  });
  expect(newHash).not.toBe(oldHash);
  await page.getByRole("tab", { name: "Follow-Up Calls", exact: true }).click();
  const call = page.getByRole("article", {
    name: `Follow-up call: Call Today ${run}`,
  });
  const dial = call.getByRole("link", {
    name: "Call +1 (814) 555-0100",
    exact: true,
  });
  await expect(dial).toHaveAttribute("href", "tel:+18145550100");
  await dial.scrollIntoViewIfNeeded();
  const size = await dial.boundingBox();
  expect(size!.height).toBeGreaterThanOrEqual(48);
  await call.getByRole("checkbox", { name: "Handled today" }).check();
  await expect(
    call.getByRole("checkbox", { name: "Handled today" }),
  ).toBeChecked();
  expect(
    (await db.from("contact_events").select("id").eq("lead_id", callLead)).data,
  ).toHaveLength(0);
  await expect(
    call.getByRole("checkbox", { name: "Handled today" }),
  ).toBeEnabled();
  await call.getByRole("checkbox", { name: "Handled today" }).uncheck();
  await expect(
    call.getByRole("button", { name: "No Answer", exact: true }),
  ).toBeEnabled();
  await call.getByRole("button", { name: "No Answer", exact: true }).click();
  await expect(
    call.getByText("Recorded: No Answer", { exact: true }),
  ).toBeVisible();
  expect(
    (
      await db
        .from("leads")
        .select("follow_up_date")
        .eq("id", callLead)
        .single()
    ).data?.follow_up_date,
  ).toBe(nextBusinessDay(new Date()));
  const geometry = await page.locator(".playbook").evaluate((root) => ({
    width: document.documentElement.scrollWidth,
    viewport: innerWidth,
    small: Array.from(
      root.querySelectorAll(
        "p,label,button,input:not([type=checkbox]),textarea",
      ),
    ).filter(
      (e) =>
        getComputedStyle(e).display !== "none" &&
        parseFloat(getComputedStyle(e).fontSize) < 16,
    ).length,
    shortButtons: Array.from(root.querySelectorAll("button")).filter(
      (e) =>
        e.getBoundingClientRect().height > 0 &&
        e.getBoundingClientRect().height < 48,
    ).length,
  }));
  expect(geometry.width).toBeLessThanOrEqual(geometry.viewport);
  expect(geometry.small).toBe(0);
  expect(geometry.shortButtons).toBe(0);
  await call.scrollIntoViewIfNeeded();
  await page.screenshot({
    path: info.outputPath("playbook-calls.png"),
    fullPage: false,
  });
});
