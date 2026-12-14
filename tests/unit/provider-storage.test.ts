import { beforeEach, afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mock = vi.hoisted(() => ({ request: vi.fn(), caps: vi.fn() }));
vi.mock("../../src/lib/models/provider-http", () => ({
  providerRequest: mock.request,
}));
vi.mock("../../src/lib/chat/server", () => ({
  chatOwner: vi.fn(),
  chatCapabilities: mock.caps,
}));
import { saveProvider } from "../../src/lib/models/server";
import { unseal } from "../../src/lib/acquisition/crypto";
beforeEach(() => {
  vi.stubEnv(
    "MODEL_CONNECTION_ENCRYPTION_KEY",
    Buffer.alloc(32, 8).toString("base64"),
  );
  vi.stubEnv("IRRELEVANT_DESKTOP", "false");
  mock.request.mockResolvedValue({ data: [{ id: "synthetic-model" }] });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
it("verifies with models-only request, encrypts per identity and returns metadata without the key", async () => {
  const rpc = vi.fn<
      (
        name: string,
        args: { payload: Record<string, unknown> },
      ) => Promise<{ error: null; data: unknown }>
    >(async () => ({
      error: null,
      data: {
        connections: [
          {
            provider_kind: "openai",
            model_id: "synthetic-model",
            usage_enabled: false,
          },
        ],
      },
    })),
    c = {
      organization: { id: "orgA" },
      user: { id: "userA" },
      db: { rpc },
    } as unknown as Parameters<typeof saveProvider>[0];
  const result = await saveProvider(c, {
    provider_kind: "openai",
    base_url: "https://ignored.invalid",
    model_id: "synthetic-model",
    api_key: "SYNTHETIC_KEY",
    usage_enabled: false,
  });
  expect(mock.request).toHaveBeenCalledTimes(1);
  expect(mock.request.mock.calls[0][0]).toBe(
    "https://api.openai.com/v1/models",
  );
  expect(mock.request.mock.calls[0]).toHaveLength(2);
  const payload = rpc.mock.calls[0][1].payload as {
    usage_enabled: boolean;
    encrypted_key: string;
  };
  expect(payload.usage_enabled).toBe(false);
  expect(payload.encrypted_key).not.toContain("SYNTHETIC_KEY");
  expect(
    unseal(payload.encrypted_key, "orgA:userA:openai", Buffer.alloc(32, 8)),
  ).toEqual({ key: "SYNTHETIC_KEY" });
  expect(JSON.stringify(result)).not.toContain("SYNTHETIC_KEY");
  expect(JSON.stringify(result)).not.toContain("encrypted_key");
});
it("refuses missing encryption before contacting a cloud provider", async () => {
  vi.stubEnv("MODEL_CONNECTION_ENCRYPTION_KEY", "");
  const c = { organization: { id: "A" }, user: { id: "U" } } as Parameters<
    typeof saveProvider
  >[0];
  await expect(
    saveProvider(c, {
      provider_kind: "openai",
      base_url: "https://api.openai.com/v1",
      model_id: "synthetic-model",
      api_key: "SYNTHETIC_KEY",
    }),
  ).rejects.toThrow("encryption key");
  expect(mock.request).not.toHaveBeenCalled();
});
