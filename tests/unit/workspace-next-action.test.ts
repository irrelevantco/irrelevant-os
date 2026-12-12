import { describe, expect, it } from "vitest";
import { workspaceNextAction } from "../../src/lib/workspace-next-action";
const today = "2026-12-12";
const empty = { stages: [], qualified: [], next: null };
describe("workspace next action", () => {
  it("prioritizes a recorded due follow-up without claiming sending eligibility", () => {
    const result = workspaceNextAction(
      {
        stages: [{ status: "Ready for Outreach", count: 2 }],
        qualified: [{ id: "qualified" }],
        next: { id: "due", next_follow_up: today },
      },
      today,
    );
    expect(result.href).toBe("/dashboard/outreach/due");
    expect(result.reason).toContain("Review its contact history");
  });
  it("does not treat a future reminder as due", () => {
    expect(
      workspaceNextAction(
        {
          ...empty,
          next: { id: "future", next_follow_up: "2027-01-01" },
          stages: [{ status: "Ready for Outreach", count: 1 }],
        },
        today,
      ).href,
    ).toBe("/dashboard/outreach");
  });
  it("uses an actual qualified lead ID before the general research queue", () => {
    expect(
      workspaceNextAction(
        {
          ...empty,
          stages: [{ status: "Discovered", count: 20 }],
          qualified: [{ id: "real-lead" }],
        },
        today,
      ).href,
    ).toBe("/dashboard/research/real-lead");
    expect(
      workspaceNextAction(
        {
          ...empty,
          stages: [
            { status: "Qualified", count: 2 },
            { status: "Researching", count: 1 },
          ],
        },
        today,
      ).href,
    ).toBe("/dashboard/research");
  });
  it("offers import for an empty workspace or only closed/suppressed leads", () => {
    expect(workspaceNextAction(empty, today).href).toBe("/dashboard/imports");
    expect(
      workspaceNextAction(
        {
          ...empty,
          stages: [
            { status: "Won", count: 3 },
            { status: "Lost", count: 2 },
            { status: "Suppressed", count: 4 },
          ],
        },
        today,
      ).href,
    ).toBe("/dashboard/imports");
  });
});
