import { expect, it, vi, afterEach } from "vitest";
import { classify } from "../../src/lib/email/reply-classifier";
import { slots, visitLabel } from "../../src/lib/calendar/corry-slots";
import { findEvent, createEvent } from "../../src/lib/calendar/visits";
import { replyHash } from "../../src/lib/email/approval";
import { gmailSend } from "../../src/lib/acquisition/google-http";
afterEach(() => {
  vi.unstubAllGlobals();
});
it.each([
  ["5.1.1", "bounce"],
  ["5.7.1", "bounce"],
  ["4.4.7", "auto_reply"],
  ["4.2.0", "auto_reply"],
])("DSN %s", (code, kind) =>
  expect(
    classify({ From: "MAILER-DAEMON@example.org" }, "Status: " + code),
  ).toBe(kind),
);
it("separates people from out of office replies", () => {
  expect(classify({}, "Out of the office")).toBe("auto_reply");
  expect(classify({ "Auto-Submitted": "auto-replied" }, "Thanks")).toBe(
    "auto_reply",
  );
  expect(classify({}, "Sure, Tuesday? version 5.1.1")).toBe("genuine");
});
it("skips Sundays through DST and leaves one hour for travel", () => {
  const now = new Date("2027-03-13T16:00Z");
  const result = slots(
    [{ start: "2027-03-15T13:00Z", end: "2027-03-15T14:00Z" }],
    now,
  );
  expect(result).toEqual([
    "2027-03-13T17:00:00.000Z",
    "2027-03-13T17:30:00.000Z",
    "2027-03-15T15:00:00.000Z",
  ]);
  expect(visitLabel(result[2])).toContain("11:00");
  expect(slots([], new Date("2027-11-07T05:00Z"))[0]).toBe(
    "2027-11-08T14:00:00.000Z",
  );
});
it("binds thread and content and posts only once on timeout", async () => {
  const p = {
    organization_id: "org",
    lead_id: "l",
    sender_email: "s@example.com",
    to_email: "t@example.com",
    thread_id: "abc",
    subject: "Re: hello",
    body: "hello",
  };
  expect(replyHash(p)).not.toBe(replyHash({ ...p, body: "hello " }));
  expect(replyHash(p)).not.toBe(replyHash({ ...p, thread_id: "other" }));
  const mock = vi.fn(async (_url: unknown, init?: RequestInit) => {
    const payload = JSON.parse(String(init?.body));
    expect(payload.threadId).toBe("abc");
    expect(Buffer.from(payload.raw, "base64url").toString()).toContain(
      "In-Reply-To: <a@test>\r\nReferences: <a@test>",
    );
    throw Error("timeout");
  });
  await expect(
    gmailSend(
      "mock",
      {
        recipient: p.to_email,
        subject: p.subject,
        body: p.body,
        thread_id: p.thread_id,
        rfc_message_id: "<a@test>",
      },
      mock,
    ),
  ).rejects.toThrow("timeout");
  expect(mock).toHaveBeenCalledTimes(1);
});
it("reconciles by property and time then summary and uses stable calendar IDs", async () => {
  const b = {
    id: "aa-bb",
    lead_id: "l",
    event_summary: "Visit",
    location_text: "Erie",
    starts_at: "2027-03-15T15:00Z",
    ends_at: "2027-03-15T15:15Z",
    status: "unknown_outcome",
  };
  const mock = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ items: [] }))
    .mockResolvedValueOnce(
      Response.json({
        items: [
          { summary: "Visit", start: { dateTime: b.starts_at }, id: "e" },
        ],
      }),
    )
    .mockResolvedValueOnce(Response.json({ id: "aabb" }));
  vi.stubGlobal("fetch", mock);
  expect(await findEvent("mock", b)).toBe("e");
  expect(mock.mock.calls[0][0]).toContain("irrelevant_booking_id");
  expect(mock.mock.calls[1][0]).toContain("timeMin");
  expect(await createEvent("mock", b)).toBe("aabb");
  expect(JSON.parse(mock.mock.calls[2][1].body)).toMatchObject({
    id: "aabb",
    reminders: { useDefault: false },
  });
});
