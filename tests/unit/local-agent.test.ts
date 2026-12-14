import { describe, it, expect } from "vitest";
import {
  readFileSync,
  mkdtempSync,
  writeFileSync,
  existsSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  localModelName,
  localModelInfo,
  checkLocalModel,
  localInferenceTransport,
  warmLocalModel,
  replyDeadlineMs,
  assertLocalPrompt,
  OLLAMA_ORIGIN,
} from "../../src/lib/chat/local-policy";
const info = { capabilities: ["completion", "tools"] };
describe("local inference boundaries", () => {
  it("extends only local work inside the existing concurrency lease", () => {
    expect(replyDeadlineMs("ollama")).toBe(75000);
    expect(replyDeadlineMs("ollama")).toBeLessThan(90000);
    for (const name of ["chatgpt", "openai", "workspace"])
      expect(replyDeadlineMs(name)).toBe(45000);
  });
  it("rejects cloud names, remote aliases and models without tools", () => {
    expect(localModelName("irrelevant-agent:8b")).toBe("irrelevant-agent:8b");
    for (const name of [
      "gemma4:cloud",
      "gpt-oss:120b-cloud",
      "https://untrusted.example/model",
    ])
      expect(() => localModelName(name)).toThrow();
    for (const value of [
      { ...info, remote_model: "remote" },
      { ...info, remote_host: "https://ollama.com" },
      { capabilities: ["completion"] },
      {},
    ])
      expect(() => localModelInfo(value)).toThrow();
  });
  it("checks metadata over only the fixed local endpoint without redirects", async () => {
    const seen: unknown[] = [];
    const fetcher: typeof fetch = async (input, init) => {
      seen.push({
        url: String(input),
        method: init?.method,
        body: JSON.parse(String(init?.body)),
        redirect: init?.redirect,
      });
      return Response.json(info);
    };
    expect(await checkLocalModel("irrelevant-agent:8b", fetcher)).toEqual({
      local: true,
      tools: true,
    });
    expect(seen).toEqual([
      {
        url: OLLAMA_ORIGIN + "/api/show",
        method: "POST",
        body: { model: "irrelevant-agent:8b" },
        redirect: "error",
      },
    ]);
  });
  it("bounds metadata and requires an existing installed model", async () => {
    await expect(
      checkLocalModel(
        "qwen3:8b",
        async () => new Response("missing", { status: 404 }),
      ),
    ).rejects.toThrow("find this installed model");
    await expect(
      checkLocalModel("qwen3:8b", async () => new Response("x".repeat(262145))),
    ).rejects.toThrow("too large");
  });
  it("disables thinking and bounds output without altering tools or cancellation", async () => {
    let payload: Record<string, unknown> = {},
      options: RequestInit | undefined;
    const signal = new AbortController().signal;
    const fetcher: typeof fetch = async (input, init) => {
      if (String(input).endsWith("/api/ps"))
        return Response.json({
          models: [
            {
              name: "qwen3:8b",
              size: 5000,
              size_vram: 5000,
              context_length: 4096,
            },
          ],
        });
      if (String(input).endsWith("/api/show"))
        return Response.json({ ...info, parameters: "num_ctx 4096" });
      if (String(input).endsWith("/api/generate"))
        return Response.json({ done: true });
      options = init;
      payload = JSON.parse(String(init?.body));
      return new Response("");
    };
    const call = localInferenceTransport(fetcher);
    const response = await call(OLLAMA_ORIGIN + "/v1/chat/completions", {
      method: "POST",
      signal,
      body: JSON.stringify({
        model: "qwen3:8b",
        max_tokens: 800,
        stream: true,
        tools: [{ type: "function" }],
        messages: [{ role: "user", content: "Hello" }],
      }),
    });
    await response.text();
    expect(payload.reasoning_effort).toBe("none");
    expect(payload.max_tokens).toBe(512);
    expect(payload.tools).toEqual([{ type: "function" }]);
    expect(options?.signal).toBe(signal);
    expect(options?.redirect).toBe("error");
    await expect(
      call("https://untrusted.example/v1/chat/completions", {
        method: "POST",
        body: "{}",
      }),
    ).rejects.toThrow("endpoint");
  });
  it("warms only verified local weights without prompts, messages or training", async () => {
    const bodies: unknown[] = [];
    const fetcher: typeof fetch = async (input, init) => {
      if (String(input).endsWith("/api/ps"))
        return Response.json({
          models: [
            {
              name: "irrelevant-agent:8b",
              size: 5000,
              size_vram: 5000,
              context_length: 4096,
            },
          ],
        });
      bodies.push(JSON.parse(String(init?.body)));
      return Response.json(
        String(input).endsWith("/show")
          ? { ...info, parameters: "num_ctx 4096" }
          : { done: true },
      );
    };
    expect(
      await warmLocalModel(
        "irrelevant-agent:8b",
        new AbortController().signal,
        fetcher,
      ),
    ).toBe(true);
    expect(bodies).toEqual([
      { model: "irrelevant-agent:8b" },
      { model: "irrelevant-agent:8b" },
      {
        model: "irrelevant-agent:8b",
        stream: false,
        keep_alive: "2m",
        options: { num_ctx: 4096, num_predict: 512 },
      },
    ]);
    await expect(
      warmLocalModel("alias", new AbortController().signal, async () =>
        Response.json({ ...info, remote_model: "cloud" }),
      ),
    ).rejects.toThrow("remote");
  });
  it("rejects oversized local prompts using actual UTF-8 bytes", () => {
    expect(() => assertLocalPrompt("x".repeat(12000))).not.toThrow();
    expect(() => assertLocalPrompt("💚".repeat(3001))).toThrow(
      "context is too large",
    );
  });
});
describe("reproducible profile and reviewed dataset", () => {
  const root = path.resolve("models/local-agent");
  it("pins both base manifests and preserves the canonical company guidance", () => {
    const config = JSON.parse(
      readFileSync(path.join(root, "profiles.json"), "utf8"),
    );
    expect(config.weights_trained).toBe(false);
    const guidance = readFileSync(
      path.join(root, "guidance.txt"),
      "utf8",
    ).trim();
    for (const p of Object.values(config.profiles) as {
      base: string;
      manifest_file: string;
      manifest_digest: string;
      modelfile: string;
    }[]) {
      expect(
        "sha256:" +
          createHash("sha256")
            .update(readFileSync(path.join(root, p.manifest_file)))
            .digest("hex"),
      ).toBe(p.manifest_digest);
      const model = readFileSync(path.join(root, p.modelfile), "utf8");
      expect(model).toContain(`FROM ${p.base}\n`);
      expect(model).toContain(guidance);
      expect(model).not.toMatch(/^TEMPLATE/m);
    }
    expect(readFileSync(path.join(root, "LICENSE-Qwen.txt"), "utf8")).toContain(
      "Apache License",
    );
  });
  it("creates disjoint deterministic training/holdout files only from reviewed authorized examples", () => {
    const temp = mkdtempSync(path.join(tmpdir(), "ir-reviewed-corpus-"));
    try {
      const source = path.join(temp, "reviewed.jsonl"),
        out = path.join(temp, "out");
      const rows = Array.from({ length: 5 }, (_, i) => ({
        task: "growth_review",
        input: `Synthetic bakery ${i}: no sources supplied.`,
        approved_response:
          "No weakness is verified; prepare a sourced three-pillar research checklist.",
        evidence_status: "synthetic",
        source_urls: [],
        reviewed: true,
        authorized_for_training: true,
        reviewed_at: "2026-12-05T10:00:00Z",
      }));
      const run = () =>
        spawnSync(
          "python3",
          [
            path.join(root, "Prepare-Training.py"),
            "--input",
            source,
            "--output-dir",
            out,
          ],
          { encoding: "utf8" },
        );
      writeFileSync(source, rows.map((x) => JSON.stringify(x)).join("\n"));
      const success = run();
      expect(success.status, success.stderr).toBe(0);
      const train = readFileSync(path.join(out, "train.jsonl"), "utf8")
        .trim()
        .split("\n")
        .map((x) => JSON.parse(x));
      const holdout = readFileSync(path.join(out, "holdout.jsonl"), "utf8")
        .trim()
        .split("\n")
        .map((x) => JSON.parse(x));
      expect(train).toHaveLength(4);
      expect(holdout).toHaveLength(1);
      expect(train.some((x) => x.id === holdout[0].id)).toBe(false);
      expect(
        JSON.parse(readFileSync(path.join(out, "summary.json"), "utf8"))
          .weights_trained,
      ).toBe(false);
      expect(run().status).toBe(1);
      rmSync(out, { recursive: true });
      rows[0].reviewed = false;
      writeFileSync(source, rows.map((x) => JSON.stringify(x)).join("\n"));
      expect(run().status).toBe(1);
      expect(existsSync(out)).toBe(false);
      rows[0].reviewed = true;
      rows[0].approved_response = "Bearer SYNTHETIC_SECRET_TOKEN_NEVER_EXPORT";
      writeFileSync(source, rows.map((x) => JSON.stringify(x)).join("\n"));
      expect(run().status).toBe(1);
      expect(existsSync(out)).toBe(false);
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
  });
});
