import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ generate: vi.fn(), check: vi.fn() }));
vi.mock("ai", () => ({
  generateText: mocks.generate,
  Output: { object: () => ({}) },
}));
vi.mock("../../src/lib/chat/local-policy", async (original) => ({
  ...(await original<object>()),
  checkLocalModel: mocks.check,
}));
import {
  cardProgress,
  telephoneHref,
  newYorkDay,
} from "../../src/lib/playbook/contracts";
import { approvedPayloadHash } from "../../src/lib/acquisition/approval";
import { generatePlaybook } from "../../src/lib/playbook/generate";
import { researchReview } from "../../src/lib/engine/research";
import { PILLARS } from "../../src/lib/reviews";
beforeEach(() => {
  vi.clearAllMocks();
  mocks.check.mockResolvedValue({ local: true, tools: true });
  mocks.generate.mockResolvedValue({
    output: {
      recommendations: [
        "Review the public page",
        "Check social information manually",
        "Review the inquiry route",
      ],
      email_subject: "A free Spotlight?",
      email_draft: "Could we arrange a free 15-minute Spotlight visit?",
    },
  });
});
afterEach(() => vi.restoreAllMocks());
describe("daily Playbook cards", () => {
  it("progresses through exactly 25 cards without inventing a smaller deck", () => {
    expect(cardProgress(0, 25)).toBe("Card 1 of 25");
    expect(cardProgress(1, 25)).toBe("Card 2 of 25");
    expect(cardProgress(24, 25)).toBe("Card 25 of 25");
    expect(cardProgress(25, 25)).toBe("Reviewed 25 of 25");
    expect(cardProgress(0, 0)).toBe("No cards ready");
    expect(cardProgress(0, 3)).toBe("Card 1 of 3");
  });
  it("new saved email/audit copy creates a different exact approval hash", () => {
    const p = {
      organization_id: "11111111-1111-4111-8111-111111111111",
      lead_id: "22222222-2222-4222-8222-222222222222",
      sender_email: "operator@example.test",
      to_email: "test@example.test",
      subject: "Free 15-minute Spotlight",
      body: "Original saved pitch",
    };
    expect(
      approvedPayloadHash({ ...p, body: "Corrected saved pitch" }),
    ).not.toBe(approvedPayloadHash(p));
    expect(
      approvedPayloadHash({ ...p, subject: "Updated saved subject" }),
    ).not.toBe(approvedPayloadHash(p));
  });
  it("builds a telephone URI only from plausible saved phone numbers", () => {
    expect(telephoneHref("+1 (814) 555-0100")).toBe("tel:+18145550100");
    expect(telephoneHref("814-555-0100")).toBe("tel:8145550100");
    for (const value of [
      null,
      "",
      "javascript:alert(1)",
      "123",
      "tel:+1814",
      "8145550100 ext 9",
    ])
      expect(telephoneHref(value)).toBeNull();
  });
  it("uses New York dates rather than a UTC midnight", () => {
    expect(newYorkDay(new Date("2026-12-14T02:00:00Z"))).toBe("2026-12-13");
  });
});
const page = {
  url: "https://example.org",
  title: "Synthetic business",
  description: "",
  excerpt: "Synthetic public text",
  links: [],
  formCount: 0,
  noAI: false,
  noFollow: false,
  observed_at: "2026-12-13T12:00:00Z",
  content_hash: "synthetic",
};
const research = {
  provider: "public-web-v1",
  title: "Synthetic",
  points: researchReview([page]),
  pages: [page],
  suggested_offer: "Discuss scope",
  warning: "Unverified",
  public_contacts: [],
};
describe("local Spotlight preparation", () => {
  it("keeps captured observations/sources and never auto-verifies model suggestions", async () => {
    const result = await generatePlaybook(
      research,
      "Synthetic",
      "irrelevant-agent:8b",
      new AbortController().signal,
    );
    expect(result.points.map((p) => p.pillar)).toEqual([...PILLARS]);
    expect(result.points.map((p) => p.observation)).toEqual(
      research.points.map((p) => p.observation),
    );
    expect(
      result.points.every((p) => p.verification_status === "unverified"),
    ).toBe(true);
    expect(result.points.map((p) => p.source_url)).toEqual(
      research.points.map((p) => p.source_url),
    );
    expect(mocks.generate.mock.calls[0][0]).toMatchObject({
      maxOutputTokens: 512,
      maxRetries: 0,
    });
    expect(mocks.generate.mock.calls[0][0].system).toContain("No sending");
  });
  it("does not call a model for no-AI sources or cloud aliases", async () => {
    await expect(
      generatePlaybook(
        { ...research, pages: [{ ...page, noAI: true }] },
        "Test",
        "local",
        new AbortController().signal,
      ),
    ).rejects.toThrow("does not permit");
    await expect(
      generatePlaybook(
        research,
        "Test",
        "model:cloud",
        new AbortController().signal,
      ),
    ).rejects.toThrow("local");
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it("rejects incomplete model JSON rather than filling in a fake pitch", async () => {
    mocks.generate.mockResolvedValueOnce({
      output: { email_draft: "Partial" },
    });
    await expect(
      generatePlaybook(research, "Test", "local", new AbortController().signal),
    ).rejects.toThrow();
  });
});
