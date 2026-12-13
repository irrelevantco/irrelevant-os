import { beforeEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  caps: vi.fn(),
  research: vi.fn(),
  generate: vi.fn(),
}));
vi.mock("../../src/lib/chat/server", () => ({ chatCapabilities: mocks.caps }));
vi.mock("../../src/lib/engine/research", () => ({
  researchBusiness: mocks.research,
}));
vi.mock("../../src/lib/playbook/generate", () => ({
  generatePlaybook: mocks.generate,
}));
vi.mock("../../src/lib/acquisition/google", () => ({ googleStatus: vi.fn() }));
import { processPlaybook } from "../../src/lib/playbook/server";
const id = "11111111-1111-4111-8111-111111111111",
  lease = "22222222-2222-4222-8222-222222222222";
beforeEach(() => {
  vi.clearAllMocks();
  mocks.caps.mockResolvedValue({ local: true });
  mocks.research.mockResolvedValue({ points: [], pages: [] });
  mocks.generate.mockResolvedValue({
    points: [],
    email_draft: "Synthetic",
    email_subject: "Synthetic",
  });
});
function context(active = true) {
  const rpc = vi.fn(
    async (_name: string, args: { payload: { op: string } }) => ({
      error: null,
      data:
        args.payload.op === "claim"
          ? {
              job: {
                id,
                lease_token: lease,
                input: { ai_model: "synthetic-local" },
              },
              business: { name: "Synthetic", website: "https://example.org" },
            }
          : args.payload.op === "active"
            ? { active }
            : { saved: true },
    }),
  );
  return {
    rpc,
    c: {
      db: { rpc },
      organization: { id },
      user: { id },
    } as unknown as Parameters<typeof processPlaybook>[0],
  };
}
it("refuses hosted model execution before claiming or reading websites", async () => {
  mocks.caps.mockResolvedValueOnce({ local: false });
  const { c, rpc } = context();
  await expect(
    processPlaybook(c, new AbortController().signal),
  ).rejects.toThrow("bundled PC");
  expect(rpc).not.toHaveBeenCalled();
  expect(mocks.research).not.toHaveBeenCalled();
  expect(mocks.generate).not.toHaveBeenCalled();
});
it("rechecks the lease/pause after website capture and before model execution", async () => {
  const { c, rpc } = context(false);
  expect(await processPlaybook(c, new AbortController().signal)).toMatchObject({
    processed: true,
    failed: true,
  });
  expect(mocks.generate).not.toHaveBeenCalled();
  expect(rpc).toHaveBeenLastCalledWith(
    "playbook_control",
    expect.objectContaining({
      payload: expect.objectContaining({
        op: "finish",
        error: expect.any(String),
      }),
    }),
  );
});
it("finishes one bounded proposal without sending email or preparing another job", async () => {
  const { c, rpc } = context();
  expect(await processPlaybook(c, new AbortController().signal)).toEqual({
    processed: true,
  });
  expect(mocks.generate).toHaveBeenCalledTimes(1);
  expect(rpc.mock.calls.map(([, args]) => args.payload.op)).toEqual([
    "claim",
    "active",
    "finish",
  ]);
});
it("stores a controlled failure instead of provider frames or an automatic retry", async () => {
  const { c, rpc } = context();
  mocks.generate.mockRejectedValueOnce(Error("PRIVATE provider frame"));
  expect(await processPlaybook(c, new AbortController().signal)).toMatchObject({
    failed: true,
  });
  expect(JSON.stringify(rpc.mock.calls)).not.toContain("PRIVATE");
  expect(mocks.generate).toHaveBeenCalledTimes(1);
});
