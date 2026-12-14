import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { assertLocalTestEnvironment } from "../integration/local-guard";
const { url, key } = assertLocalTestEnvironment();
test("four workflow branches, editable directives, native routes and phone-sized dock", async ({
  page,
}, info) => {
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 390, height: 844 });
  const run = randomUUID().slice(0, 8),
    email = `directive-ui-${run}@example.test`,
    password = `Synthetic-${randomUUID()}!`;
  const db = createClient(url, key, { auth: { persistSession: false } });
  expect((await db.auth.signUp({ email, password })).error).toBeNull();
  const org = (
    await db.rpc("create_organization", {
      organization_name: `Directive UI ${run}`,
    })
  ).data!;
  let modelCalls = 0;
  page.on("request", (r) => {
    if (r.url().includes("/api/assistant/chat")) modelCalls++;
  });
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Enter your workspace", exact: true })
    .click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto("/dashboard/workflows?memory=1");
  await expect(
    page.getByLabel("Four workflow branches").getByRole("link"),
  ).toHaveCount(4);
  await expect(
    page.getByRole("heading", {
      name: "Company & System Services",
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.getByLabel("Operating directives")).toHaveValue(/Erie, PA/);
  await page
    .getByRole("switch", {
      name: "Automatic campaign preparation",
      exact: true,
    })
    .check();
  await page
    .getByRole("button", { name: "Save Memory & Directives", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Memory saved" }),
  ).toBeVisible();
  const saved = (
    await db.rpc("directive_control", { org, payload: { op: "context" } })
  ).data as unknown as { memory: { mode: string; revision: number } };
  expect(saved.memory.mode).toBe("automatic_preparation");
  expect(saved.memory.revision).toBe(2);
  await page
    .getByRole("switch", {
      name: "Automatic campaign preparation",
      exact: true,
    })
    .uncheck();
  await page
    .getByRole("button", { name: "Save Memory & Directives", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Memory saved" }),
  ).toBeVisible();
  const launcher = page.getByRole("button", {
    name: "Open iR Agent composer",
    exact: true,
  });
  await launcher.click();
  const dock = page.getByRole("region", {
    name: "Quick Agent message",
    exact: true,
  });
  await expect(dock.getByLabel("Directive goal")).toBeFocused();
  await dock.getByLabel("Directive goal").fill("Open today's calls");
  await dock
    .getByRole("button", { name: "Show my next steps", exact: true })
    .click();
  const route = dock.getByRole("link", {
    name: "Open today's calls →",
    exact: true,
  });
  await expect(route).toHaveAttribute("href", "/dashboard/playbook?tab=calls");
  const measurements = await dock.evaluate((el) => ({
    overflow: document.documentElement.scrollWidth > innerWidth,
    buttons: [...el.querySelectorAll("button")]
      .filter((b) => b.getBoundingClientRect().height > 0)
      .map((b) => b.getBoundingClientRect().height),
    small: [...el.querySelectorAll("p,label,button,input,select,a")].filter(e=>parseFloat(getComputedStyle(e).fontSize)<16).map(e=>({tag:e.tagName,text:e.textContent?.slice(0,70),size:getComputedStyle(e).fontSize})),
  }));
  expect(measurements.overflow).toBe(false);
  expect(measurements.buttons.every((h) => h >= 48)).toBe(true);
  expect(measurements.small).toEqual([]);
  expect(modelCalls).toBe(0);
  await page.screenshot({
    path: info.outputPath("native-directive-dock.png"),
    scale: "css",
  });
  await route.click();
  await expect(
    page.getByRole("tab", { name: "Follow-Up Calls", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  const denied = await page.request.post("/api/agent/directive", {
    headers: { Origin: "https://untrusted.example.test" },
    data: { intent: "create_plan", goal: "" },
  });
  expect(denied.status()).toBe(403);
});
