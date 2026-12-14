import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { assertLocalTestEnvironment } from "../integration/local-guard";
test("Reply Inbox and phone-only workflow", async ({ page }, info) => {
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 390, height: 844 });
  const { url, key } = assertLocalTestEnvironment(),
    db = createClient(url, key, { auth: { persistSession: false } }),
    run = randomUUID(),
    email = run + "@example.test",
    password = "Test-" + run;
  await db.auth.signUp({ email, password });
  const org = (
    await db.rpc("create_organization", {
      organization_name: "Replies " + run.slice(0, 7),
    })
  ).data;
  const lead = (
    await db.rpc("create_prospect", {
      payload: {
        organization_id: org,
        name: "Erie Test",
        email: "test@example.test",
        industry: "Cleaning",
        location: "Erie PA",
      },
    })
  ).data;
  expect(
    (
      await db.rpc("reply_control", {
        org,
        p: {
          op: "sync",
          address: "test@example.test",
          classification: "genuine",
          received: new Date().toISOString(),
          message: "m",
          thread: "t",
          subject: "Spotlight",
          body: "Yes please",
        },
      })
    ).error,
  ).toBeNull();
  await page.goto("/login");
  await page.getByLabel("Email address", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Enter your workspace" }).click();
  await page.waitForURL(/dashboard/);
  await page.goto("/dashboard/replies");
  await expect(page.getByText("Yes please", { exact: true })).toBeVisible();
  expect(
    await page
      .locator(".reply-space button,.reply-space input,.reply-space a")
      .evaluateAll((xs) =>
        xs.every(
          (x) =>
            x.getBoundingClientRect().height >= 48 &&
            parseFloat(getComputedStyle(x).fontSize) >= 16,
        ),
      ),
  ).toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Interested", exact: true }).click();
  await expect(page.getByText("0 conversations")).toBeVisible();
  await page.goto("/dashboard/replies?view=phone&lead=" + lead);
  await page.getByRole("button", { name: "Mark replied by phone" }).click();
  await expect(page.getByText("Phone reply recorded")).toBeVisible();
  await page.getByRole("link", { name: "Warm leads", exact: true }).click();
  await expect(page.getByRole("link", { name: /Erie Test/ })).toBeVisible();
});
