import { createRequire } from "node:module";
import { mkdtemp, rm, mkdir } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import http from "node:http";
import path from "node:path";
import os from "node:os";
import { assertLocalTestEnvironment } from "../tests/integration/local-guard.ts";
assertLocalTestEnvironment();
const require = createRequire(import.meta.url),
  { chatGPTFixture } = require("../tests/fixtures/chatgpt.cjs");
const dir = await mkdtemp(path.join(os.tmpdir(), "ir-chatgpt-e2e-"));
await mkdir("work", { recursive: true });
const fixture = await chatGPTFixture(dir),
  cap = randomBytes(32).toString("hex");
let child, runner;
const control = http.createServer(async (req, res) => {
  if (req.headers.authorization !== `Bearer ${cap}`) {
    res.writeHead(403);
    res.end();
    return;
  }
  let body = "";
  for await (const part of req) {
    body += part;
    if (body.length > 4096) {
      res.writeHead(413);
      res.end();
      return;
    }
  }
  try {
    const data = JSON.parse(body || "{}");
    let result;
    if (data.op === "approve") {
      const r = await fixture.approve();
      result = { status: r.status };
    } else if (data.op === "mode") {
      if (
        !["complete", "failed", "incomplete", "interrupted"].includes(data.mode)
      )
        throw Error("Unsupported fixture mode");
      fixture.controls.mode = data.mode;
      result = { ok: true };
    } else if (data.op === "inspect")
      result = {
        payloads: fixture.payloads,
        auth_is_plan: fixture.authorizations.every((x) =>
          x.startsWith("Bearer SYNTHETIC_ACCESS_"),
        ),
      };
    else throw Error("Unknown fixture command");
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(result));
  } catch {
    res.writeHead(400);
    res.end();
  }
});
await new Promise((resolve) => control.listen(0, "127.0.0.1", resolve));
const origin = "http://127.0.0.1:3032";
const log = createWriteStream("work/chatgpt-e2e-server.log");
function end() {
  child?.kill("SIGTERM");
  runner?.kill("SIGTERM");
  fixture.close();
  control.closeAllConnections();
  control.close();
}
process.on("SIGINT", end);
process.on("SIGTERM", end);
try {
  child = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "dev",
      "--hostname",
      "127.0.0.1",
      "--port",
      "3032",
    ],
    {
      env: {
        ...process.env,
        APP_URL: origin,
        IRRELEVANT_DESKTOP: "true",
        IR_DISABLE_DEV_CACHE: "true",
        IR_CHATGPT_BROKER_URL: fixture.broker.url,
        IR_CHATGPT_BROKER_TOKEN: fixture.broker.token,
        OPENAI_API_KEY: "SYNTHETIC_FORBIDDEN_API_KEY",
        AI_CHAT_DAILY_USD_CAP: "0",
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  child.stdout.pipe(log);
  child.stderr.pipe(log);
  let ready = false;
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null)
      throw Error("Test application exited before readiness");
    if ((await fetch(`${origin}/login`).catch(() => null))?.ok) {
      ready = true;
      break;
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  if (!ready) throw Error("Test application did not start");
  runner = spawn(
    process.execPath,
    [
      "node_modules/@playwright/test/cli.js",
      "test",
      "chatgpt-plan.spec.ts",
      ...process.argv.slice(2).filter((arg) => arg.startsWith("--project=")),
      ...(process.argv.includes("--with-chat-regression")
        ? ["chat.spec.ts", "workspace-layout.spec.ts"]
        : []),
    ],
    {
      env: {
        ...process.env,
        PLAYWRIGHT_BASE_URL: origin,
        IR_CHAT_LOCAL_TEST: "true",
        IR_CHATGPT_FIXTURE_URL: `http://127.0.0.1:${control.address().port}`,
        IR_CHATGPT_FIXTURE_TOKEN: cap,
      },
      stdio: "inherit",
    },
  );
  const code = await new Promise((resolve) => runner.on("exit", resolve));
  if (code !== 0) throw Error("ChatGPT plan browser verification failed");
} finally {
  end();
  log.end();
  await rm(dir, { recursive: true, force: true });
}
