import { question } from "./card-steps";
import { openAgentComposer } from "./navigation";
import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { createClient } from "@supabase/supabase-js";
import { unzipSync, strFromU8 } from "fflate";
import { assertLocalTestEnvironment } from "../integration/local-guard";
const { url, key } = assertLocalTestEnvironment();
async function workspace(page: Page) {
  const run = randomUUID().slice(0, 8);
  const email = `chat-ui-${run}@example.test`,
    password = `Synthetic-only-${randomUUID()}!`;
  await page.goto("/signup");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page).toHaveURL(/onboarding$/);
  await page.getByLabel("Organization name").fill(`Synthetic chat UI ${run}`);
  await page
    .getByRole("button", { name: "Create organization", exact: true })
    .click();
  await page.getByRole("link", { name: "Set up later", exact: true }).click();
  await expect(page).toHaveURL(/dashboard$/);
  const launcher = page.getByRole("button", {
    name: "Open iR Agent composer",
    exact: true,
  });
  await expect(launcher).toHaveAttribute("aria-expanded", "false");
  await expect(
    page.getByLabel("Message iR Agent", { exact: true }),
  ).toHaveCount(0);
  await openAgentComposer(page);
  const input = page.getByLabel("Message iR Agent", { exact: true });
  await expect(input).toBeFocused();
  await input.fill("Unsent preparation note");
  await input.press("Escape");
  await expect(launcher).toBeFocused();
  await expect(launcher).toHaveAttribute("aria-expanded", "false");
  await openAgentComposer(page);
  await expect(input).toHaveValue("Unsent preparation note");
  expect(
    (await (await page.request.get("/api/assistant")).json()).messages,
  ).toHaveLength(0);
  await input.clear();
  await expect(
    page.getByRole("button", { name: "Send agent message", exact: true }),
  ).toBeDisabled();
  return { run, email, password };
}
async function addLead(page: Page, name: string) {
  await page.getByRole("link", { name: "New business", exact: true }).click();
  await page.getByLabel("Business name", { exact: true }).fill(name);
  await question(page, 2);
  await page.getByLabel("Industry", { exact: true }).fill("Plumbing");
  await question(page, 3);
  await page.getByLabel("Location", { exact: true }).fill("Erie PA");
  await question(page, 12);
  await page
    .getByRole("button", { name: "Add to pipeline", exact: true })
    .click();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  return page.url().split("/").at(-1)!;
}
async function ask(page: Page, text: string) {
  await openAgentComposer(page);
  await page.getByLabel("Message iR Agent", { exact: true }).fill(text);
  await page
    .getByRole("button", { name: "Send agent message", exact: true })
    .click();
  await expect(page).toHaveURL(/dashboard\/agents$/);
}
async function settings(page: Page) {
  await openAgentComposer(page);
  await page
    .getByRole("button", { name: "Agent settings", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "iR Agent settings",
    exact: true,
  });
  await expect(dialog).toBeVisible();
  return dialog;
}

test("persistent chat uses live records, saves private history and keeps workflows available", async ({
  page,
}, info) => {
  const { run } = await workspace(page);
  const business = `Synthetic Chat Plumbing ${run}`;
  await addLead(page, business);
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Command center", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Your next move" }),
  ).toHaveCount(0);
  const metrics = await page
    .getByRole("region", { name: "Pipeline metrics" })
    .boundingBox();
  const gallery = await page
    .getByRole("region", { name: "Studio shortcuts" })
    .boundingBox();
  expect(metrics!.y).toBeLessThan(gallery!.y);
  await ask(page, "Give me a pipeline snapshot");
  await expect(
    page.getByRole("article", { name: "Agent response" }).last(),
  ).toContainText("1 active leads");
  await expect(
    page.getByRole("button", { name: "Stop agent response" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("textbox", { name: "Message iR Agent" }),
  ).toHaveCount(1);
  await expect(
    page.getByRole("complementary", { name: "Persistent iR Agent" }),
  ).toHaveCount(0);
  const saved = await (await page.request.get("/api/assistant")).json();
  expect(saved.messages.map((m: { role: string }) => m.role)).toEqual([
    "user",
    "assistant",
  ]);
  const thread = saved.thread_id;
  await page.reload();
  await expect(
    page.getByRole("article", { name: "Agent response" }).last(),
  ).toContainText("1 active leads");
  expect(
    (await (await page.request.get("/api/assistant")).json()).thread_id,
  ).toBe(thread);
  const dialog = await settings(page);
  await dialog.getByRole("button", { name: "memory", exact: true }).click();
  await dialog
    .getByLabel("What should this workspace remember?")
    .fill("Prefer concise morning introductions.");
  await dialog
    .getByRole("button", { name: "Save memory", exact: true })
    .click();
  await expect(
    dialog.getByRole("list", { name: "Saved workspace memories" }),
  ).toContainText("Prefer concise morning introductions.");
  await dialog
    .getByRole("button", { name: "Edit memory", exact: true })
    .click();
  await dialog
    .getByLabel("What should this workspace remember?")
    .fill("Prefer concise weekday introductions.");
  await dialog
    .getByRole("button", { name: "Update memory", exact: true })
    .click();
  await expect(
    dialog.getByRole("list", { name: "Saved workspace memories" }),
  ).toContainText("weekday introductions");
  const download = page.waitForEvent("download");
  await dialog
    .getByRole("button", {
      name: "Export this conversation and my memory notes",
    })
    .click();
  expect((await download).suggestedFilename()).toBe(
    "irrelevant-agent-conversation.json",
  );
  await dialog
    .getByRole("button", { name: "Close iR Agent settings", exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await ask(page, "Resume free preparation");
  const resume = page
    .locator(".ir-action-card")
    .filter({ hasText: "Resume free preparation" })
    .last();
  await resume
    .getByRole("button", { name: "Resume free preparation", exact: true })
    .click();
  await expect(resume).toContainText("No automatic-email policy was approved");
  await ask(page, "Research the next prospect");
  const card = page
    .locator(".ir-action-card")
    .filter({ hasText: "Queue research plan" })
    .last();
  await expect(card).toContainText(business);
  await card
    .getByRole("button", { name: "Queue research plan", exact: true })
    .click();
  await expect(card).toContainText("Preparation queued, not executed");
  const state = await (await page.request.get("/api/assistant")).json();
  const action = state.actions.find(
    (a: { kind: string }) => a.kind === "research_plan",
  );
  const again = await page.request.post("/api/assistant/actions", {
    headers: { Origin: new URL(page.url()).origin },
    data: { id: action.id },
  });
  expect(again.status()).toBe(200);
  expect((await again.json()).status).toBe("done");
  const denied = await page.request.post("/api/assistant/chat", {
    headers: { Origin: "https://untrusted.example.test" },
    data: { request_id: randomUUID(), thread_id: null, text: "run" },
  });
  expect(denied.status()).toBe(403);
  await page
    .getByText("Existing workflows and approvals", { exact: true })
    .click();
  await page
    .getByRole("link", { name: "Find businesses", exact: true })
    .click();
  await expect(page.getByLabel("Choose an area")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.goto("/dashboard/agents");
  await expect(
    page.getByRole("article", { name: "Agent response" }).last(),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath("agent-chat.png") });
});

test("focus, reduced motion, letter-pop opt-in, dialogs and toast pause keep input behavior native", async ({
  page,
}, info) => {
  await workspace(page);
  const input = page.getByLabel("Message iR Agent", { exact: true });
  await expect(input).toBeVisible();
  const before = await input.boundingBox();
  await input.focus();
  const after = await input.boundingBox();
  expect(after!.width).toBeCloseTo(before!.width, 0);
  expect(after!.height).toBeCloseTo(before!.height, 0);
  expect(after!.y).toBeCloseTo(before!.y, 0);
  expect(await input.evaluate((e) => getComputedStyle(e).borderTopColor)).toBe(
    "rgb(217, 249, 157)",
  );
  let dialog = await settings(page);
  await dialog.getByRole("button", { name: "motion", exact: true }).click();
  await dialog
    .getByRole("switch", { name: "Letter pop in the agent composer" })
    .click();
  await expect(
    dialog.getByRole("switch", { name: "Letter pop in the agent composer" }),
  ).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.locator(".ir-prompt-chips")).toHaveCount(0);
  const settingsTip = page.getByRole("tooltip");
  await expect(settingsTip).toContainText("Model, memory and motion settings");
  expect((await settingsTip.boundingBox())!.width).toBeGreaterThan(140);
  await page.keyboard.press("Escape");
  await input.pressSequentially("a");
  await expect(page.locator(".ir-glyph-row")).toHaveText("a");
  await input.press("ArrowLeft");
  await input.press("b");
  await expect(input).toHaveValue("ba");
  await expect(page.locator(".ir-glyph-row")).toHaveText("ba");
  await input.press("Backspace");
  await expect(input).toHaveValue("a");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".ir-glyph-row")).toHaveCount(0);
  await expect(input).toHaveValue("a");
  await input.fill("Snapshot");
  const send = page.getByRole("button", {
    name: "Send agent message",
    exact: true,
  });
  await send.focus();
  await expect(page.getByRole("tooltip")).toContainText("Send message");
  expect(
    await page
      .getByRole("tooltip")
      .evaluate((e) => getComputedStyle(e).pointerEvents),
  ).toBe("none");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  dialog = await settings(page);
  await dialog.getByRole("button", { name: "model", exact: true }).click();
  await dialog
    .getByRole("button", { name: "Save agent settings", exact: true })
    .click();
  await expect(dialog).toBeHidden();
  const toast = page
    .getByRole("status")
    .filter({ hasText: "Chat settings saved." });
  await expect(toast).toBeVisible();
  await toast.hover();
  await page.waitForTimeout(4200);
  await expect(toast).toBeVisible();
  await page
    .getByRole("heading", { name: "Command center", exact: true })
    .hover();
  await expect(toast).toHaveCount(0, { timeout: 5000 });
  await page.screenshot({ path: info.outputPath("agent-dock.png") });
});

test("configured local adapter streams actual chunks and proposes tools without executing them", async ({
  page,
}) => {
  test.skip(
    process.env.IR_CHAT_LOCAL_TEST !== "true",
    "Requires explicitly enabled synthetic loopback model fixture.",
  );
  const identity = await workspace(page);
  const leadId = await addLead(
    page,
    `Synthetic Model Plumbing ${identity.run}`,
  );
  const db = createClient(url, key, { auth: { persistSession: false } });
  {
    const signed = await db.auth.signInWithPassword({
      email: identity.email,
      password: identity.password,
    });
    expect(signed.data.session).toBeTruthy();
  }
  const org = (await (await page.request.get("/api/assistant")).json())
    .organization_id;
  await db.from("company_employees").insert({
    organization_id: org,
    name: "EMPLOYEE_PRIVATE_SENTINEL",
    employee_code: `TEST-${identity.run}`,
  });
  let release: (() => void) | undefined;
  const seen: string[] = [];
  const sockets = new Set<import("node:net").Socket>();
  const server = createServer(async (req, res) => {
    if (req.url === "/api/tags") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({ models: [{ name: "synthetic-chat-model", size: 1 }] }),
      );
      return;
    }
    if (req.url === "/api/show") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          capabilities: ["completion", "tools"],
          parameters: "num_ctx 4096",
        }),
      );
      return;
    }
    if (req.url === "/api/ps") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          models: [
            {
              name: "synthetic-chat-model",
              size: 5000,
              size_vram: 5000,
              context_length: 4096,
            },
          ],
        }),
      );
      return;
    }
    if (req.url === "/api/generate") {
      let body = "";
      for await (const chunk of req) body += chunk;
      const warm = JSON.parse(body);
      expect(warm.prompt).toBeUndefined();
      expect(warm.messages).toBeUndefined();
      expect(warm.keep_alive).toBe("2m");
      expect(warm.options.num_ctx).toBe(4096);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ done: true }));
      return;
    }
    let body = "";
    for await (const chunk of req) body += chunk;
    seen.push(body);
    const parsed = JSON.parse(body);
    expect(parsed.reasoning_effort).toBe("none");
    expect(parsed.max_tokens).toBeLessThanOrEqual(512);
    const last = parsed.messages.at(-1);
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    const write = (delta: unknown, reason: string | null = null) =>
      res.write(
        `data: ${JSON.stringify({ id: "synthetic", created: 1, model: "synthetic-chat-model", choices: [{ index: 0, delta, finish_reason: reason }] })}\n\n`,
      );
    const done = (text: string) => {
      if (res.destroyed || res.writableEnded) return;
      write({ content: text });
      write({}, "stop");
      res.write(
        `data: ${JSON.stringify({ id: "synthetic", choices: [], usage: { prompt_tokens: 30, completion_tokens: 20, total_tokens: 50 } })}\n\ndata: [DONE]\n\n`,
      );
      res.end();
    };
    if (
      last.role === "user" &&
      last.content.includes("Fixture tool proposal")
    ) {
      write({
        tool_calls: [
          {
            index: 0,
            id: "synthetic-call",
            type: "function",
            function: {
              name: "propose_workflow",
              arguments: JSON.stringify({
                kind: "research_plan",
                lead_id: leadId,
              }),
            },
          },
        ],
      });
      write({}, "tool_calls");
      res.end("data: [DONE]\n\n");
    } else if (last.role === "tool")
      done("Synthetic tool proposal ready. Nothing has run.");
    else {
      write({ content: "Synthetic streamed first chunk" });
      release = () => done(" and final chunk.");
    }
  });
  server.on("connection", (s) => {
    sockets.add(s);
    s.on("close", () => sockets.delete(s));
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(11434, "127.0.0.1", resolve);
  });
  try {
    const dialog = await settings(page);
    await dialog.getByLabel("Response provider").selectOption("ollama");
    await dialog
      .getByRole("button", { name: "Check installed local models" })
      .click();
    await dialog
      .getByLabel("Choose an installed model")
      .selectOption("synthetic-chat-model");
    const kit = await page.request.get("/api/assistant/local-setup");
    expect(kit.status()).toBe(200);
    expect(kit.headers()["cache-control"]).toContain("no-store");
    const files = unzipSync(new Uint8Array(await kit.body()));
    expect(strFromU8(files["README.txt"])).toContain(
      "does not automatically update weights",
    );
    expect(
      Object.keys(files).some(
        (name) => name.includes(".env") || name.includes("token"),
      ),
    ).toBe(false);
    const rejected = await page.request.post("/api/assistant/local-warm", {
      headers: { Origin: new URL(page.url()).origin },
      data: { model: "gemma4:cloud" },
    });
    expect(rejected.status()).toBe(400);
    const foreign = await page.request.post("/api/assistant/local-warm", {
      headers: { Origin: "https://untrusted.example.test" },
      data: { model: "synthetic-chat-model" },
    });
    expect(foreign.status()).toBe(403);
    await dialog
      .getByRole("button", { name: "Warm selected model", exact: true })
      .click();
    await expect(
      dialog.getByRole("status").filter({ hasText: "Local model loaded" }),
    ).toContainText("Local model loaded");
    await dialog
      .getByRole("button", { name: "Save agent settings", exact: true })
      .click();
    await expect(dialog).toBeHidden();
    await ask(page, "Fixture stream");
    const response = page
      .getByRole("article", { name: "Agent response" })
      .last();
    await expect(response).toContainText("Synthetic streamed first chunk");
    await expect(
      page.getByRole("button", { name: "Stop agent response" }),
    ).toBeVisible();
    expect(await response.textContent()).not.toContain("final chunk");
    release?.();
    await expect(response).toContainText("final chunk");
    await expect(
      page.getByRole("button", { name: "Stop agent response" }),
    ).toHaveCount(0);
    expect(seen[0]).toContain('\\"active_leads\\":1');
    expect(seen[0]).not.toContain("EMPLOYEE_PRIVATE_SENTINEL");
    await ask(page, "Fixture tool proposal");
    await expect(
      page.getByRole("button", { name: "Queue research plan", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("article", { name: "Agent response" }).last(),
    ).toContainText("Nothing has run");
    const jobs = await db
      .from("agent_jobs")
      .select("id")
      .eq("organization_id", org);
    expect(jobs.data).toHaveLength(0);
    await ask(page, "Fixture stop response");
    await expect(
      page.getByRole("article", { name: "Agent response" }).last(),
    ).toContainText("Synthetic streamed first chunk");
    await page.getByRole("button", { name: "Stop agent response" }).click();
    await expect(
      page.getByRole("button", { name: "Stop agent response" }),
    ).toHaveCount(0);
    await expect
      .poll(async () => {
        const r = await page.request.get("/api/assistant");
        return (await r.json()).messages.at(-1)?.status;
      })
      .toBe("stopped");
    await page.reload();
    await expect(
      page.getByRole("article", { name: "Agent response" }).last(),
    ).toContainText("Synthetic streamed first chunk");
    await expect(
      page.getByRole("article", { name: "Agent response" }).last(),
    ).not.toContainText("final chunk");
    const denied = await page.request.post("/api/assistant/settings", {
      headers: { Origin: new URL(page.url()).origin },
      data: {
        op: "settings",
        provider: "openai",
        model: "",
        daily_paid_usd: 1,
        paid_approved: true,
        use_activity: true,
      },
    });
    expect(denied.status()).toBe(400);
  } finally {
    release?.();
    for (const socket of sockets) socket.destroy();
    await new Promise<void>((r) => server.close(() => r()));
    await db.auth.signOut({ scope: "local" });
  }
});
