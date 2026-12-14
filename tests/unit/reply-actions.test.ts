import { it, expect, vi, beforeEach } from "vitest";
import { randomUUID } from "node:crypto";
import { replyHash } from "../../src/lib/email/approval";
import { POST } from "../../src/app/api/replies/[threadId]/send/route";
const { send, context } = vi.hoisted(() => ({
  send: vi.fn(),
  context: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("../../src/lib/context", () => ({ requireContext: context }));
vi.mock("../../src/lib/acquisition/google", () => ({
  accessToken: async () => "mock",
  googleStatus: async () => ({
    state: "connected",
    sender_email: "s@example.com",
    has_reply_scope: true,
    runtime: "web",
  }),
  credentialKeyId: () => "test",
}));
vi.mock("../../src/lib/acquisition/google-http", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../src/lib/acquisition/google-http")
  >()),
  verifyGoogleAccount: async () => "s@example.com",
  gmailSend: send,
}));
const org = randomUUID(),
  lead = randomUUID(),
  id = randomUUID(),
  origin = "https://test.example.com",
  message = "m";
const envelope = {
  organization_id: org,
  lead_id: lead,
  thread_id: "thread",
  sender_email: "s@example.com",
  to_email: "t@example.com",
  subject: "Re: Visit",
  body: "hello",
};
const rpc = vi.fn();
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", origin);
  vi.stubEnv("IRRELEVANT_DESKTOP", "false");
  vi.clearAllMocks();
  rpc.mockResolvedValue({ data: randomUUID() });
  const q = {
    select: () => q,
    eq: () => q,
    single: () => q,
    throwOnError: async () => ({
      data: {
        lead_id: lead,
        gmail_thread_id: "thread",
        rfc_id: "<ref@example.com>",
        latest_gmail_message_id: message,
        sender_email: envelope.to_email,
      },
    }),
  };
  context.mockResolvedValue({
    user: { id: "test" },
    organization: { id: org },
    role: "owner",
    db: { rpc, from: () => q },
  });
});
const submit = (body = "hello") =>
  POST(
    new Request(origin + "/api/replies/" + id + "/send", {
      method: "POST",
      headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify({
        org,
        message,
        approved: true,
        hash: replyHash(envelope),
        subject: envelope.subject,
        body,
      }),
    }),
    { params: Promise.resolve({ threadId: id }) },
  );
it("rejects edited approvals before claiming", async () => {
  expect((await submit("changed")).status).toBe(409);
  expect(rpc).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
});
it("does not dispatch when suppression blocks claim", async () => {
  rpc.mockResolvedValueOnce({ error: { message: "Blocked recipient" } });
  expect((await submit()).status).toBe(409);
  expect(send).not.toHaveBeenCalled();
});
it("records uncertainty without repeating the Gmail request", async () => {
  send.mockRejectedValueOnce(new Error("timeout"));
  expect((await submit()).status).toBe(409);
  expect(send).toHaveBeenCalledTimes(1);
  expect(rpc.mock.calls.at(-1)?.[1].p).toMatchObject({
    result: "unknown_outcome",
  });
});
