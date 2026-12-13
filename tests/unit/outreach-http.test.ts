import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  context: vi.fn(),
  send: vi.fn(),
  approve: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/lib/context", () => ({ requireContext: mocks.context }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("@/lib/acquisition/dispatch", async (original) => ({
  ...(await original<object>()),
  sendOutreach: mocks.send,
  approveOutreach: mocks.approve,
}));
import { DispatchConflict } from "../../src/lib/acquisition/dispatch";
import { POST as send } from "../../src/app/api/outreach/send/route";
import { POST as approve } from "../../src/app/api/outreach/approve/route";
const origin = "http://localhost:3030";
const input = {
  id: "33333333-3333-4333-8333-333333333333",
  approved_payload_hash: "a".repeat(64),
};
const request = (from = origin) =>
  new Request(`${origin}/api/outreach/send`, {
    method: "POST",
    headers: { Origin: from, "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("APP_URL", origin);
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
  vi.stubEnv("IRRELEVANT_DESKTOP", "false");
  mocks.context.mockResolvedValue({
    role: "owner",
    db: {},
    organization: { id: "org" },
    user: { id: "user" },
  });
});
afterEach(() => vi.unstubAllEnvs());
it.each(["hash mismatch", "recipient suppressed", "sender disconnected"])(
  "returns HTTP 409 for %s",
  async (reason) => {
    mocks.send.mockRejectedValueOnce(new DispatchConflict(reason));
    const response = await send(request());
    expect(response.status).toBe(409);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ error: reason });
  },
);
it("returns 202 for uncertain outcome, 502 for definitive rejection, 200 only for sent", async () => {
  for (const [status, code] of [
    ["unknown_outcome", 202],
    ["failed", 502],
    ["sent", 200],
  ] as const) {
    mocks.send.mockResolvedValueOnce({ status });
    expect((await send(request())).status).toBe(code);
  }
});
it("denies cross-origin and non-owner dispatches before executing a send", async () => {
  expect((await send(request("https://other.example.test"))).status).toBe(403);
  mocks.context.mockResolvedValueOnce({ role: "member" });
  expect((await send(request())).status).toBe(403);
  mocks.context.mockRejectedValueOnce(Error("NEXT_REDIRECT;/login"));
  expect((await send(request())).status).toBe(401);
  expect(mocks.send).not.toHaveBeenCalled();
});
it("stores approval without dispatching and refuses non-JSON requests", async () => {
  mocks.approve.mockResolvedValueOnce(input);
  expect((await approve(request())).status).toBe(200);
  expect(mocks.send).not.toHaveBeenCalled();
  expect(
    (
      await approve(
        new Request(`${origin}/api/outreach/approve`, {
          method: "POST",
          headers: { Origin: origin },
          body: "invalid",
        }),
      )
    ).status,
  ).toBe(400);
});
