import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const google = vi.hoisted(() => ({ token: vi.fn(), health: vi.fn() }));
vi.mock("../../src/lib/acquisition/google", () => ({
  accessToken: google.token,
  googleStatus: google.health,
  credentialKeyId: () => "test",
}));
import {
  approvedPayloadHash,
  nextBusinessDay,
} from "../../src/lib/acquisition/approval";
import {
  DispatchConflict,
  sendOutreach,
} from "../../src/lib/acquisition/dispatch";
import { dispatchFailure } from "../../src/lib/acquisition/dispatch-http";
import { ENABLE_LEGACY_CAMPAIGNS } from "../../src/lib/acquisition/outreach-policy";
const org = "11111111-1111-4111-8111-111111111111",
  lead = "22222222-2222-4222-8222-222222222222",
  id = "33333333-3333-4333-8333-333333333333";
const payload = {
  organization_id: org,
  lead_id: lead,
  sender_email: "contact.irrelevantcollective@gmail.com",
  to_email: "operator@example.test",
  subject: "Synthetic café",
  body: "Exact body\r\n🟢 — café.  \n",
};
const hash = approvedPayloadHash(payload);
beforeEach(() => {
  vi.clearAllMocks();
  google.token.mockResolvedValue("synthetic-token");
  google.health.mockResolvedValue({
    state: "connected",
    sender_email: payload.sender_email,
  });
});
afterEach(() => vi.unstubAllEnvs());
function fixture(changed = false, blocked = false) {
  let claimed = false;
  const rpc = vi.fn(async (op: string) => {
    if (op === "claim_email_delivery") {
      if (blocked)
        return {
          error: { code: "P0001", message: "Recipient suppressed" },
          data: null,
        };
      if (claimed) return { data: null, error: null };
      claimed = true;
      return {
        data: {
          id,
          lead_id: lead,
          sender_email: payload.sender_email,
          recipient: payload.to_email,
          subject: payload.subject,
          body: changed ? "Tampered" : payload.body,
          approved_payload_hash: hash,
        },
        error: null,
      };
    }
    return { data: { saved: true }, error: null };
  });
  return {
    c: {
      db: { rpc },
      organization: { id: org },
      user: { id: lead },
    } as unknown as Parameters<typeof sendOutreach>[0],
    rpc,
  };
}
describe("exact-payload single-message dispatch", () => {
  it("canonical hash changes for each approved field and exact body whitespace", () => {
    expect(
      approvedPayloadHash({ ...payload, to_email: "OPERATOR@example.test" }),
    ).toBe(hash);
    for (const value of [
      { ...payload, organization_id: lead },
      { ...payload, lead_id: org },
      { ...payload, sender_email: "other@example.test" },
      { ...payload, to_email: "other@example.test" },
      { ...payload, subject: "Other" },
      { ...payload, body: payload.body.trim() },
    ])
      expect(approvedPayloadHash(value)).not.toBe(hash);
  });
  it("returns 409 on a hash mismatch without calling Gmail", async () => {
    const { c, rpc } = fixture(true);
    const transport = vi.fn();
    const error = await sendOutreach(
      c,
      { id, approved_payload_hash: hash },
      transport,
    ).catch((e) => e);
    expect(error).toBeInstanceOf(DispatchConflict);
    expect(dispatchFailure(error).status).toBe(409);
    expect(transport).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenLastCalledWith(
      "finish_email_delivery",
      expect.objectContaining({
        payload: expect.objectContaining({ status: "failed" }),
      }),
    );
  });
  it("returns 409 on a suppressed recipient before provider HTTP", async () => {
    const { c } = fixture(false, true);
    const transport = vi.fn();
    const error = await sendOutreach(
      c,
      { id, approved_payload_hash: hash },
      transport,
    ).catch((e) => e);
    expect(dispatchFailure(error).status).toBe(409);
    expect(transport).not.toHaveBeenCalled();
  });
  it("returns 409 for a disconnected/missing verified sender", async () => {
    const { c, rpc } = fixture();
    google.health.mockResolvedValue({
      state: "disconnected",
      sender_email: null,
    });
    const transport = vi.fn();
    const error = await sendOutreach(
      c,
      { id, approved_payload_hash: hash },
      transport,
    ).catch((e) => e);
    expect(dispatchFailure(error).status).toBe(409);
    expect(rpc).not.toHaveBeenCalled();
    expect(transport).not.toHaveBeenCalled();
  });
  it("records timeout as unknown_outcome, never retries and cannot claim it again", async () => {
    const { c, rpc } = fixture();
    const transport = vi
      .fn()
      .mockRejectedValue(new DOMException("Timeout", "TimeoutError"));
    expect(
      (await sendOutreach(c, { id, approved_payload_hash: hash }, transport))
        .status,
    ).toBe("unknown_outcome");
    expect(transport).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenLastCalledWith(
      "finish_email_delivery",
      expect.objectContaining({
        payload: expect.objectContaining({
          status: "unknown_outcome",
          approved_payload_hash: hash,
        }),
      }),
    );
    await expect(
      sendOutreach(c, { id, approved_payload_hash: hash }, transport),
    ).rejects.toBeInstanceOf(DispatchConflict);
    expect(transport).toHaveBeenCalledTimes(1);
  });
  it("records one successful provider ID/thread and a definitive rejection separately", async () => {
    const { c, rpc } = fixture();
    const transport = vi
      .fn()
      .mockResolvedValue(
        new Response(
          '{"id":"synthetic-message","threadId":"synthetic-thread"}',
        ),
      );
    expect(
      (await sendOutreach(c, { id, approved_payload_hash: hash }, transport))
        .status,
    ).toBe("sent");
    expect(transport).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenLastCalledWith(
      "finish_email_delivery",
      expect.objectContaining({
        payload: expect.objectContaining({
          status: "sent",
          message_id: "synthetic-message",
          thread_id: "synthetic-thread",
        }),
      }),
    );
    const second = fixture();
    transport.mockResolvedValue(new Response("{}", { status: 403 }));
    expect(
      (
        await sendOutreach(
          second.c,
          { id, approved_payload_hash: hash },
          transport,
        )
      ).status,
    ).toBe("failed");
  });
  it("a successful Gmail call with uncertain DB completion stays unknown and never sends again", async () => {
    const { c, rpc } = fixture();
    const transport = vi
      .fn()
      .mockResolvedValue(new Response('{"id":"known-id"}'));
    rpc.mockImplementationOnce(async () => ({
      data: {
        id,
        lead_id: lead,
        sender_email: payload.sender_email,
        recipient: payload.to_email,
        subject: payload.subject,
        body: payload.body,
        approved_payload_hash: hash,
      },
      error: null,
    }));
    rpc.mockImplementationOnce(async () => {
      throw Error("DB network lost");
    });
    expect(
      (await sendOutreach(c, { id, approved_payload_hash: hash }, transport))
        .status,
    ).toBe("unknown_outcome");
    expect(transport).toHaveBeenCalledTimes(1);
  });
  it("legacy campaigns stay false even when an environment flag says true", () => {
    vi.stubEnv("ENABLE_LEGACY_CAMPAIGNS", "true");
    expect(ENABLE_LEGACY_CAMPAIGNS).toBe(false);
  });
});
describe("next New York business-day call", () => {
  it.each([
    ["2026-12-11T20:00:00Z", "2026-12-14"],
    ["2026-12-12T20:00:00Z", "2026-12-14"],
    ["2026-12-13T20:00:00Z", "2026-12-14"],
    ["2026-12-15T02:00:00Z", "2026-12-15"],
    ["2027-03-13T04:30:00Z", "2027-03-15"],
    ["2026-11-01T05:30:00Z", "2026-11-02"],
  ])("%s → %s", (instant, expected) =>
    expect(nextBusinessDay(new Date(instant))).toBe(expected),
  );
});
