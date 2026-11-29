import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chatGPTFixture } = require("../fixtures/chatgpt.cjs");
const scope = "a".repeat(64),
  foreign = "b".repeat(64);
async function fixture(
  run: (
    f: Awaited<ReturnType<typeof chatGPTFixture>>,
    dir: string,
  ) => Promise<void>,
) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "ir-chatgpt-"));
  let f;
  try {
    f = await chatGPTFixture(dir);
    await run(f, dir);
  } finally {
    f?.close();
    await rm(dir, { recursive: true, force: true });
  }
}
async function connect(f: Awaited<ReturnType<typeof chatGPTFixture>>) {
  expect((await f.call("connect", { scope })).status).toBe(200);
  expect((await f.approve()).status).toBe(200);
  const state = await (await f.call("status", { scope })).json();
  return state.accounts[0];
}
describe("personal desktop ChatGPT plan boundary", () => {
  it(
    "bounds provider bytes even when hidden/tool events exceed the text limit",
    async () =>
      fixture(async (f) => {
        const account = await connect(f);
        await f.call("acknowledge", { scope, account_id: account.id });
        f.controls.mode = "oversize";
        await expect(
          (async () => {
            const r = await f.call("inference", {
              scope,
              account_id: account.id,
              payload: {
                model: "synthetic-chatgpt-model",
                input: [{ role: "user", content: "Fixture large stream" }],
                store: false,
                stream: true,
              },
            });
            await r.text();
          })(),
        ).rejects.toThrow();
      }),
    15000,
  );
  it(
    "cancels an active provider stream when its account signs out",
    async () =>
      fixture(async (f) => {
        const account = await connect(f);
        await f.call("acknowledge", { scope, account_id: account.id });
        f.controls.mode = "hold";
        const response = await f.call("inference", {
          scope,
          account_id: account.id,
          payload: {
            model: "synthetic-chatgpt-model",
            input: [{ role: "user", content: "Fixture hold" }],
            store: false,
            stream: true,
          },
        });
        expect(response.status).toBe(200);
        const reader = response.body!.getReader();
        expect((await reader.read()).done).toBe(false);
        const drain = (async () => {
          while (!(await reader.read()).done) {
            /* consume until cancellation */
          }
        })();
        const outcome = expect(drain).rejects.toThrow();
        await f.call("disconnect", { scope, account_id: account.id });
        await outcome;
      }),
    15000,
  );
  it(
    "verifies PKCE and signed identity, isolates owners, encrypts credentials and refuses API-style inference",
    async () =>
      fixture(async (f, dir) => {
        expect(
          (
            await fetch(`${f.broker.url}/status`, {
              method: "POST",
              body: JSON.stringify({ scope }),
            })
          ).status,
        ).toBe(403);
        expect(
          (
            await f.call(
              "status",
              { scope },
              { Origin: "https://attacker.example.test" },
            )
          ).status,
        ).toBe(403);
        expect((await f.call("connect", { scope })).status).toBe(200);
        const url = new URL(f.urls[0]);
        expect(url.origin).toBe("https://auth.openai.com");
        expect(url.searchParams.get("client_id")).toBe("dynamic_agent_client");
        expect(url.searchParams.get("agent_name_hint")).toBe("iRRELEVANT OS");
        expect(url.searchParams.get("code_challenge_method")).toBe("S256");
        expect((await f.approve({ wrongState: true })).status).toBe(400);
        expect((await f.approve()).status).toBe(200);
        const state = await (await f.call("status", { scope })).json(),
          account = state.accounts[0];
        expect(account.connected).toBe(true);
        expect(account.notice_pending).toBe(true);
        expect(JSON.stringify(state)).not.toContain("SYNTHETIC_ACCESS");
        expect(
          (await (await f.call("status", { scope: foreign })).json()).accounts,
        ).toHaveLength(0);
        expect(
          (await f.call("models", { scope: foreign, account_id: account.id }))
            .status,
        ).toBe(400);
        expect(
          (await readFile(path.join(dir, "chatgpt-plan.bin"))).toString(),
        ).not.toContain("SYNTHETIC_ACCESS");
        expect(
          (await f.call("acknowledge", { scope, account_id: account.id }))
            .status,
        ).toBe(200);
        const base = {
          scope,
          account_id: account.id,
          payload: {
            model: "synthetic-chatgpt-model",
            input: [{ role: "user", content: "Hi" }],
            store: false,
            stream: true,
          },
        };
        expect(
          (
            await f.call("inference", {
              ...base,
              payload: { ...base.payload, max_output_tokens: 800 },
            })
          ).status,
        ).toBe(400);
        expect(f.payloads).toHaveLength(0);
        const r = await f.call("inference", base);
        expect(r.status).toBe(200);
        expect(await r.text()).toContain("response.completed");
        expect(f.payloads).toHaveLength(1);
        expect(
          f.authorizations.every((x: string) =>
            x.startsWith("Bearer SYNTHETIC_ACCESS_"),
          ),
        ).toBe(true);
        expect(
          (await f.call("disconnect", { scope, account_id: account.id }))
            .status,
        ).toBe(200);
        expect(f.controls.revocations).toBe(1);
        expect(
          (await (await f.call("status", { scope })).json()).accounts[0]
            .connected,
        ).toBe(false);
      }),
    15000,
  );
  it(
    "rejects missing plan permission, invalid nonce, wrong issuer and expired authorization without enabling billing",
    async () =>
      fixture(async (f) => {
        f.controls.scopes = "openid email";
        expect((await f.call("connect", { scope })).status).toBe(200);
        expect((await f.approve()).status).toBe(400);
        f.controls.scopes = null;
        f.controls.nonce = "wrong";
        await f.call("connect", { scope });
        expect((await f.approve()).status).toBe(400);
        f.controls.nonce = null;
        f.controls.issuer = "https://attacker.example.test";
        await f.call("connect", { scope });
        expect((await f.approve()).status).toBe(400);
        f.controls.issuer = null;
        await f.call("connect", { scope });
        f.advance(301000);
        expect((await f.approve()).status).toBe(400);
        expect(
          (await (await f.call("status", { scope })).json()).accounts,
        ).toHaveLength(0);
        expect(f.payloads).toHaveLength(0);
      }),
    15000,
  );
  it(
    "serializes rotating refreshes and never resurrects a signed-out session",
    async () =>
      fixture(async (f) => {
        f.controls.expires = 120;
        const account = await connect(f);
        f.advance(61000);
        let release!: () => void;
        f.controls.holdRefresh = new Promise<void>((r) => {
          release = r;
        });
        const first = f.call("models", { scope, account_id: account.id }),
          second = f.call("models", { scope, account_id: account.id });
        await expect.poll(() => f.controls.refreshes).toBe(1);
        release();
        expect((await first).status).toBe(200);
        expect((await second).status).toBe(200);
        expect(f.controls.refreshes).toBe(1);
        f.advance(61000);
        f.controls.holdRefresh = new Promise<void>((r) => {
          release = r;
        });
        const pending = f.call("models", { scope, account_id: account.id });
        await expect.poll(() => f.controls.refreshes).toBe(2);
        const signedOut = await f.call("disconnect", {
          scope,
          account_id: account.id,
        });
        expect((await signedOut.json()).revoked).toBe(false);
        release();
        expect((await pending).status).toBe(400);
        expect(
          (await (await f.call("status", { scope })).json()).accounts[0]
            .connected,
        ).toBe(false);
      }),
    15000,
  );
  it(
    "refuses plaintext storage before opening authorization and retains stable registration on reconnect",
    async () =>
      fixture(async (f) => {
        f.controls.encrypted = false;
        expect((await f.call("connect", { scope })).status).toBe(400);
        expect(f.urls).toHaveLength(0);
        f.controls.encrypted = true;
        const a = await connect(f),
          initial = new URL(f.urls[0]);
        await f.call("disconnect", { scope, account_id: a.id });
        await f.call("connect", { scope, account_id: a.id });
        const retry = new URL(f.urls.at(-1));
        expect(retry.searchParams.get("client_id")).not.toBe(
          "dynamic_agent_client",
        );
        expect(retry.searchParams.get("ext_agent_host_id")).toBe(
          initial.searchParams.get("ext_agent_host_id"),
        );
        expect(retry.searchParams.has("id_token_hint")).toBe(false);
        expect((await f.approve()).status).toBe(200);
        expect(
          (await (await f.call("status", { scope })).json()).accounts,
        ).toHaveLength(1);
      }),
    15000,
  );
});
