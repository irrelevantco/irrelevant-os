import { openAgentComposer } from "./navigation";
import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { assertLocalTestEnvironment } from "../integration/local-guard";
assertLocalTestEnvironment();
test.skip(
  !process.env.IR_CHATGPT_FIXTURE_URL,
  "Run npm run test:chatgpt-e2e for isolated desktop-broker protocol verification.",
);
async function fixture(data: Record<string, unknown>) {
  const r = await fetch(process.env.IR_CHATGPT_FIXTURE_URL!, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.IR_CHATGPT_FIXTURE_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });
  expect(r.status).toBe(200);
  return r.json();
}
test("Windows plan consent, model selection, streamed tools, usage failure and disconnect keep API billing off", async ({
  page,
}) => {
  test.setTimeout(120000);
  const run = randomUUID().slice(0, 8);
  await page.goto("/signup");
  await page.getByLabel("Email address").fill(`plan-${run}@example.test`);
  await page
    .getByLabel("Password", { exact: true })
    .fill(`Synthetic-${randomUUID()}!`);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page).toHaveURL(/onboarding$/);
  await page.getByLabel("Organization name").fill(`Synthetic Plan ${run}`);
  await page
    .getByRole("button", { name: "Create organization", exact: true })
    .click();
  await page.getByRole("link", { name: "Set up later", exact: true }).click();
  await expect(page).toHaveURL(/dashboard$/);
  const inspectBefore = await fixture({ op: "inspect" }),
    baseline = inspectBefore.payloads.length;
  await openAgentComposer(page);
  const settingsButton = page.getByRole("button", {
    name: "Agent settings",
    exact: true,
  });
  await settingsButton.click();
  const dialog = page.getByRole("dialog", {
    name: "iR Agent settings",
    exact: true,
  });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Response provider").selectOption("chatgpt");
  await dialog
    .getByRole("button", { name: "Continue with ChatGPT", exact: true })
    .click();
  await expect(
    dialog.getByRole("button", { name: "Cancel sign-in", exact: true }),
  ).toBeVisible();
  expect((await fixture({ op: "approve" })).status).toBe(200);
  const notice = page.getByRole("dialog", {
    name: "You're using your ChatGPT plan",
    exact: true,
  });
  await expect(notice).toBeVisible();
  await notice.getByRole("button", { name: "Got it", exact: true }).click();
  await expect(notice).toBeHidden();
  await expect(
    dialog.getByRole("combobox", { name: "ChatGPT model", exact: true }),
  ).toBeEnabled();
  await dialog
    .getByRole("combobox", { name: "ChatGPT model", exact: true })
    .selectOption("synthetic-chatgpt-model");
  await dialog
    .getByRole("button", { name: "Save agent settings", exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByText("Using ChatGPT plan", { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Message iR Agent", { exact: true })
    .fill("Fixture plan tool");
  await page
    .getByRole("button", { name: "Send agent message", exact: true })
    .click();
  await expect(page).toHaveURL(/dashboard\/agents$/);
  await expect(
    page.getByRole("article", { name: "Agent response" }).last(),
  ).toContainText("Synthetic ChatGPT plan response");
  await expect(
    page.getByRole("button", { name: "Stop agent response" }),
  ).toHaveCount(0);
  const state = await (await page.request.get("/api/assistant")).json();
  expect(state.settings.provider).toBe("chatgpt");
  expect(state.settings.daily_paid_usd).toBe(0);
  expect(state.capabilities.paid).toBe(false);
  expect(
    state.actions.some(
      (x: { kind: string; status: string }) =>
        x.kind === "resume" && x.status === "proposed",
    ),
  ).toBe(true);
  expect(state.messages.at(-1).status).toBe("complete");
  const inspect = await fixture({ op: "inspect" });
  expect(inspect.auth_is_plan).toBe(true);
  expect(inspect.payloads.length - baseline).toBe(2);
  for (const payload of inspect.payloads.slice(baseline)) {
    expect(payload.store).toBe(false);
    expect(payload.stream).toBe(true);
    expect(payload.max_output_tokens).toBeUndefined();
    expect(payload.previous_response_id).toBeUndefined();
    expect(
      payload.input.some((x: { role?: string }) => x.role === "system"),
    ).toBe(false);
    expect(
      payload.tools.every((x: { type: string }) => x.type === "namespace"),
    ).toBe(true);
  }
  for (const mode of ["failed", "incomplete", "interrupted"]) {
    await fixture({ op: "mode", mode });
    await page
      .getByLabel("Message iR Agent", { exact: true })
      .fill(`Fixture plan ${mode}`);
    await page
      .getByRole("button", { name: "Send agent message", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Stop agent response" }),
    ).toHaveCount(0);
    await expect
      .poll(async () => {
        const saved = await (await page.request.get("/api/assistant")).json();
        return saved.messages.at(-1)?.status;
      })
      .toBe("error");
  }
  await expect(
    page.getByRole("link", { name: "Manage usage", exact: true }),
  ).toHaveAttribute("href", "https://chatgpt.com/settings/usage");
  expect((await fixture({ op: "inspect" })).payloads.length - baseline).toBe(5);
  await fixture({ op: "mode", mode: "complete" });
  await settingsButton.click();
  await dialog
    .getByRole("button", { name: "Sign out of ChatGPT", exact: true })
    .click();
  await expect(
    dialog.getByRole("button", { name: /Reconnect synthetic-chatgpt/ }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page
    .getByLabel("Message iR Agent", { exact: true })
    .fill("Fixture signed out");
  await page
    .getByRole("button", { name: "Send agent message", exact: true })
    .click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Connect ChatGPT" }),
  ).toBeVisible();
  expect((await fixture({ op: "inspect" })).payloads.length - baseline).toBe(5);
});
