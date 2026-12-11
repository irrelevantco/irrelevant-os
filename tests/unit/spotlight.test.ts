import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  SPOTLIGHT_TEMPLATES,
  SPOTLIGHT_TEMPLATE_SOURCE,
  renderSpotlightTemplate,
  spotlightTemplateSchema,
} from "../../src/lib/outreach/spotlight-templates";
import { spotlightStages, spotlightTasks } from "../../src/lib/spotlight";
import { STATUSES } from "../../src/lib/domain";
import { draftSchema } from "../../src/lib/reviews";
import {
  workspaceNavigation,
  navigationForWorkspace,
} from "../../src/lib/workspace-navigation";
import {
  sendBlockers,
  type SendReadiness,
} from "../../src/lib/acquisition/send-readiness";
const source = readFileSync("data/spotlight/spotlight-templates.json");
const pack = JSON.parse(source.toString());
describe("supplied Spotlight copy", () => {
  it("preserves the draft field bounds including the required 60-character call script", () => {
    const draft = {
      lead_id: "a9b9c9d9-1234-4123-8123-123456789012",
      email_draft: "Synthetic draft only",
      call_script: "x".repeat(60),
      next_follow_up: "",
    };
    expect(draftSchema.safeParse(draft).success).toBe(true);
    for (const call_script of ["", "x".repeat(59), "x".repeat(6001)])
      expect(draftSchema.safeParse({ ...draft, call_script }).success).toBe(
        false,
      );
    expect(
      draftSchema.safeParse({ ...draft, email_draft: "x".repeat(12001) })
        .success,
    ).toBe(false);
  });
  it("rejects expanded copy that exceeds the existing draft field limit", () => {
    const template = SPOTLIGHT_TEMPLATES.find(
      (t) => t.id === "enquiry-response-templates",
    )!;
    expect(() =>
      renderSpotlightTemplate(
        template,
        Object.fromEntries(
          template.placeholders.map((key) => [key, "x".repeat(3000)]),
        ),
      ),
    ).toThrow(/too long/);
  });
  it("preserves every supplied body, subject and metadata and the conversion paragraph verbatim", () => {
    expect(createHash("sha256").update(source).digest("hex")).toBe(
      SPOTLIGHT_TEMPLATE_SOURCE.sha256,
    );
    expect(SPOTLIGHT_TEMPLATE_SOURCE.version).toBe(pack.version);
    expect(SPOTLIGHT_TEMPLATES).toHaveLength(7);
    for (const original of pack.templates) {
      const template = SPOTLIGHT_TEMPLATES.find((t) => t.id === original.id)!;
      expect(template.body).toBe(original.body);
      expect(template.subject ?? null).toBe(original.subject);
      expect(template.requiresVerifiedDetail).toBe(
        original.requires_verified_detail,
      );
      expect(template.stage).toBe(original.stage);
      expect(template.channel).toBe(original.channel);
    }
    const offer = SPOTLIGHT_TEMPLATES.find(
      (t) => t.id === "local-presence-offer",
    )!;
    expect(offer.body).toContain(
      "Founding Member conversion (after the free Spotlight video is delivered):",
    );
    expect(offer.body).toContain("Member access is not OS access:");
    expect(offer.body).toContain(
      "New websites, ongoing posting, extra travel, additional filming, and paid outside tools are quoted separately.",
    );
  });
  it("blocks missing verified evidence and never substitutes imported hypotheses", () => {
    for (const template of SPOTLIGHT_TEMPLATES.filter(
      (t) => t.requiresVerifiedDetail,
    )) {
      for (const verified_detail of [undefined, " ", "{{verified_detail}}"])
        expect(() =>
          renderSpotlightTemplate(template, {
            verified_detail,
            audit_hypothesis_not_verified:
              "Assumed weakness; must never be copied",
          }),
        ).toThrow(/verified/);
      const rendered = renderSpotlightTemplate(template, {
        verified_detail: "The supplied service page lists same-day estimates.",
        specific_idea: "Meet the team",
      });
      expect(rendered.body).toContain(
        "The supplied service page lists same-day estimates.",
      );
      expect(rendered.body).not.toContain("Assumed weakness");
    }
  });
  it("leaves unknown identity visible and replaces tokens without recursive expansion", () => {
    const rendered = renderSpotlightTemplate(SPOTLIGHT_TEMPLATES[0], {
      verified_detail: "Recorded source",
      business_name: "Example $& {{sender_email}}",
    });
    expect(rendered.body).toContain("Example $& {{sender_email}}");
    expect(rendered.body).toContain("{{postal_address}}");
    expect(rendered.subject).toBe(
      "A free short video for Example $& {{sender_email}}?",
    );
    expect(() =>
      spotlightTemplateSchema.parse({
        ...SPOTLIGHT_TEMPLATES[0],
        placeholders: [],
      }),
    ).toThrow();
  });
  it("does not grant evidence, identity, suppression or sending approval", () => {
    const body = renderSpotlightTemplate(SPOTLIGHT_TEMPLATES[0], {
      verified_detail: "Recorded observation",
    }).body;
    const state: SendReadiness = {
      googleConnected: false,
      gmailSendGranted: false,
      sendingEnabled: false,
      agentsPaused: true,
      reviewApproved: false,
      savedDraft: body,
      recipient: "public@example.test",
      senderName: "",
      senderEmail: "",
      postalAddress: "",
      leadStatus: "Suppressed",
    };
    expect(sendBlockers(state, "fixture").map((b) => b.code)).toEqual(
      expect.arrayContaining([
        "google",
        "sending",
        "paused",
        "review",
        "name",
        "sender",
        "address",
        "closed",
      ]),
    );
  });
});
describe("Spotlight navigation and honest counts", () => {
  it("uses the original CRM enum once and never substitutes the old two-qualified snapshot", () => {
    const counts = {
      Discovered: 13,
      Qualified: 0,
      "Ready for Outreach": 7,
      "Meeting Scheduled": 2,
      "Audit Delivered": 3,
      "Proposal Sent": 4,
      Suppressed: 1,
    };
    expect(spotlightStages(counts).map((s) => s.status)).toEqual([...STATUSES]);
    expect(
      spotlightStages(counts).find((s) => s.status === "Qualified")?.count,
    ).toBe(0);
    expect(spotlightTasks(counts, null).map((t) => t.href)).toEqual([
      "/dashboard/research",
      "/dashboard/outreach",
      "/dashboard/schedule",
      "/dashboard/studio",
      "/dashboard/audits",
    ]);
    expect(spotlightTasks(counts, null)[3].count).toBeNull();
    expect(spotlightTasks(counts, 8)[3]).toMatchObject({
      count: 8,
      unit: "synced project labels",
    });
  });
  it("keeps the four groups in order and destinations unique in each sidebar experience", () => {
    expect(workspaceNavigation.map((g) => g.title)).toEqual([
      "Workspace",
      "Growth",
      "Automation",
      "Workspace tools",
    ]);
    for (const kind of ["business", "creator", "agency"] as const)
      for (const workflow of ["agency", "company", "creator"] as const) {
        const links = navigationForWorkspace(kind, true, workflow).flatMap(
          (g) => g.items.map((i) => i.href),
        );
        expect(links.filter((h) => h === "/dashboard/grow")).toHaveLength(1);
        expect(new Set(links).size).toBe(links.length);
        expect(links).toContain("/dashboard/studio");
        expect(links).toContain("/dashboard/workspace");
        if (workflow === "company")
          expect(links).toContain("/dashboard/company#people");
      }
  });
});
