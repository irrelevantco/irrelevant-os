import { describe, it, expect, vi } from "vitest";
import {
  randomToken,
  tokenHash,
  safeNext,
  boundGrant,
  readGrant,
} from "../../src/lib/models/links";
import { seal, unseal } from "../../src/lib/acquisition/crypto";
import { providerURL, workerOnline } from "../../src/lib/models/contracts";
import {
  prepareGPU,
  acquireGPU,
  SAFE_CONTEXT,
  BATCH_MODEL,
  FAST_MODEL,
} from "../../src/lib/models/ollama";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url),
  { authTarget } = require("../../desktop/auth-links.cjs");
describe("connection link and credential boundaries", () => {
  it("uses 32 random bytes and hash-only database tokens", () => {
    const a = randomToken(),
      b = randomToken();
    expect(a).not.toBe(b);
    expect(Buffer.from(a, "base64url")).toHaveLength(32);
    expect(tokenHash(a)).toMatch(/^[a-f0-9]{64}$/);
    expect(() => tokenHash("bad")).toThrow();
  });
  it("binds encrypted credentials to the organization, user and provider", () => {
    const key = Buffer.alloc(32, 7),
      value = seal({ key: "synthetic-private-key" }, "orgA:userA:openai", key);
    expect(value).not.toContain("synthetic-private-key");
    expect(unseal(value, "orgA:userA:openai", key)).toEqual({
      key: "synthetic-private-key",
    });
    expect(() => unseal(value, "orgB:userA:openai", key)).toThrow();
  });
  it("rejects forged/expired tenant continuation grants and external next URLs", () => {
    const grant = boundGrant("A", "U", "synthetic-key", 1000);
    expect(readGrant(grant, "synthetic-key", 2000)?.org).toBe("A");
    expect(readGrant(grant, "wrong", 2000)).toBeNull();
    expect(readGrant(grant, "synthetic-key", 602000)).toBeNull();
    expect(safeNext("https://evil.test")).toBe("/dashboard");
    expect(safeNext(`/connect/${randomToken()}`)).toMatch(/^\/connect\//);
  });
  it("accepts only fixed desktop auth routes, never arbitrary protocol commands", () => {
    expect(
      authTarget(
        "irrelevant-os://auth/confirm?token_hash=" + "a".repeat(64),
        "http://127.0.0.1:3030",
      ),
    ).toContain("/auth/confirm?token_hash=");
    for (const url of [
      "irrelevant-os://shell/run?cmd=bad",
      "file:///private",
      "irrelevant-os://auth/callback?code=x",
    ])
      expect(() => authTarget(url, "http://127.0.0.1:3030")).toThrow();
  });
  it("limits local endpoints and accurately reports stale/revoked workers", () => {
    expect(providerURL("local_openai", "http://127.0.0.1:1234/v1")).toBe(
      "http://127.0.0.1:1234/v1",
    );
    for (const u of [
      "http://example.com/v1",
      "http://127.0.0.1:22/v1",
      "http://127.0.0.1:1234/admin",
    ])
      expect(() => providerURL("local_openai", u)).toThrow();
    expect(workerOnline(new Date(100000).toISOString(), null, 159999)).toBe(
      true,
    );
    expect(workerOnline(new Date(100000).toISOString(), null, 160000)).toBe(
      false,
    );
    expect(
      workerOnline(new Date(100000).toISOString(), "revoked", 100000),
    ).toBe(false);
  });
});
describe("8GB GPU discipline", () => {
  it("unloads Fast before loading batch at 4096 and never overlaps a local caller", async () => {
    const seen: {
      model?: string;
      keep_alive?: unknown;
      options?: { num_ctx: number };
    }[] = [];
    let selected = FAST_MODEL;
    const fetcher: typeof fetch = async (input, init) => {
      if (String(input).endsWith("/api/ps"))
        return Response.json({
          models: selected
            ? [
                {
                  name: selected,
                  size: 5000000000,
                  size_vram: 5000000000,
                  context_length: 4096,
                },
              ]
            : [],
        });
      if (String(input).endsWith("/api/show"))
        return Response.json({
          capabilities: ["completion", "tools"],
          parameters: "num_ctx 4096",
        });
      const b = JSON.parse(String(init?.body));
      seen.push(b);
      selected = b.keep_alive === 0 ? "" : b.model;
      return Response.json({ done: true });
    };
    const release = acquireGPU();
    expect(() => acquireGPU()).toThrow("busy");
    try {
      await prepareGPU(BATCH_MODEL, new AbortController().signal, fetcher);
    } finally {
      release();
    }
    expect(SAFE_CONTEXT).toBe(4096);
    expect(seen[0]).toMatchObject({ model: FAST_MODEL, keep_alive: 0 });
    expect(seen[1]).toMatchObject({
      model: BATCH_MODEL,
      keep_alive: "2m",
      options: { num_ctx: 4096 },
    });
  });
  it("refuses partial CPU placement and unloads the failed profile", async () => {
    const fetcher = vi.fn<typeof fetch>(async (input) =>
      String(input).endsWith("/api/ps")
        ? Response.json({
            models: [
              { name: BATCH_MODEL, size: 6000000000, size_vram: 1000000000 },
            ],
          })
        : String(input).endsWith("/api/show")
          ? Response.json({
              capabilities: ["completion", "tools"],
              parameters: "num_ctx 4096",
            })
          : Response.json({ done: true }),
    );
    await expect(
      prepareGPU(BATCH_MODEL, new AbortController().signal, fetcher),
    ).rejects.toThrow("not fully");
    expect(
      fetcher.mock.calls.some(([, i]) =>
        String(i?.body).includes('"keep_alive":0'),
      ),
    ).toBe(true);
  });
});
