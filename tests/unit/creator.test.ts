import { describe, it, expect } from "vitest";
import {
  creatorProfileSchema,
  emptyCreatorProfile,
  goalCents,
  profileExport,
  workspaceKindSchema,
} from "../../src/lib/creator/contracts";
import { navigationForWorkspace } from "../../src/lib/workspace-navigation";
const draft = () => ({
  ...emptyCreatorProfile(),
  display_name: "N A R Y — synthetic pilot",
});
describe("creator shared foundation", () => {
  it("keeps initial profiles private, self-reported and financially unknown", () => {
    const p = creatorProfileSchema.parse(draft());
    expect(p.visibility).toBe("private");
    expect(p.claims_status).toBe("self_reported");
    expect(p.monthly_income_goal_cents).toBeNull();
    expect(p.weekly_hours).toBeNull();
  });
  it("rejects administrator self-assignment and unimplemented public publishing", () => {
    expect(workspaceKindSchema.safeParse("platform_admin").success).toBe(false);
    expect(
      creatorProfileSchema.safeParse({ ...draft(), visibility: "public" })
        .success,
    ).toBe(false);
    expect(
      creatorProfileSchema.safeParse({ ...draft(), claims_status: "verified" })
        .success,
    ).toBe(false);
  });
  it("rejects unsafe links, excessive goals and false blank milestones", () => {
    for (const changes of [
      { website: "javascript:alert(1)" },
      { website: "not a URL" },
      { website: "https://name:secret@example.test" },
      { weekly_hours: 169 },
      { monthly_income_goal_cents: -1 },
      { milestone_status: "completed" },
      { milestone_due_on: "2026-02-31" },
    ])
      expect(
        creatorProfileSchema.safeParse({ ...draft(), ...changes }).success,
      ).toBe(false);
  });
  it("bounds text, portfolio references and unknown properties", () => {
    for (const changes of [
      { bio: "x".repeat(2001) },
      { portfolio_links: Array(11).fill("https://example.test/work") },
      { earnings: 10000 },
    ])
      expect(
        creatorProfileSchema.safeParse({ ...draft(), ...changes }).success,
      ).toBe(false);
  });
  it("tracks an editable milestone without converting a goal into earnings", () => {
    const p = creatorProfileSchema.parse({
      ...draft(),
      next_milestone: "Build an authorized portfolio example.",
      milestone_status: "in_progress",
      monthly_income_goal_cents: 100000,
    });
    expect(p.milestone_status).toBe("in_progress");
    expect(p).not.toHaveProperty("earnings");
  });
  it("exports portable schema-versioned profile data without credentials or a paid tier", () => {
    const p = profileExport(draft(), 2, {
      id: "synthetic-workspace",
      name: "Synthetic pilot",
    });
    expect(p.schema_version).toBe(1);
    expect(p.profile.display_name).toContain("N A R Y");
    expect(p.profile).not.toHaveProperty("token");
    expect(p).not.toHaveProperty("subscription");
  });
  it("does not invent zero income goals or accept fractional cents", () => {
    expect(goalCents("")).toBeNull();
    expect(goalCents("0")).toBe(0);
    expect(goalCents("299.99")).toBe(29999);
    expect(() => goalCents("0.001")).toThrow();
  });
  it("adds creator navigation only for creator owners and preserves business navigation", () => {
    const labels = (kind: "business" | "creator" | "agency", owner: boolean) =>
      navigationForWorkspace(kind, owner).flatMap((g) =>
        g.items.map((i) => i.label),
      );
    const business = labels("business", true);
    expect(business).toEqual(
      expect.arrayContaining([
        "Command center",
        "Leads",
        "Pipeline",
        "Grow",
        "Studio",
        "Company",
        "Workspace",
        "Settings",
      ]),
    );
    expect(labels("creator", true)).toHaveLength(business.length + 1);
    expect(labels("creator", false)).toEqual(business);
    expect(labels("creator", true)).toContain("Creator profile");
    expect(labels("creator", false)).not.toContain("Creator profile");
    expect(labels("agency", true)).not.toContain("Creator profile");
  });
});
