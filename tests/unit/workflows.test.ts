import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import {
  WORKFLOWS,
  workflowById,
  workflowHref,
  workflowRoute,
} from "../../src/lib/workflows";
const lead = "40cd7df8-e9c8-480b-aa8b-15f738e6fb6d";
describe("guided task navigation", () => {
  it("uses three to five real existing steps in each branch", () => {
    expect(WORKFLOWS).toHaveLength(5);
    for (const flow of WORKFLOWS) {
      expect(flow.steps.length).toBeGreaterThanOrEqual(3);
      expect(flow.steps.length).toBeLessThanOrEqual(5);
      for (const step of flow.steps) {
        const pathname = new URL(step.href, "https://test.invalid").pathname;
        expect(existsSync(`src/app/(workspace)${pathname}/page.tsx`)).toBe(
          true,
        );
      }
    }
  });
  it("carries a prospect through research, drafting, scheduling and back", () => {
    const research = workflowRoute(
      `/dashboard/research/${lead}`,
      new URLSearchParams(),
      true,
    )!;
    expect(research.index).toBe(1);
    expect(research.steps[2].href).toBe(`/dashboard/outreach/${lead}`);
    const next = workflowHref(
      "/dashboard/schedule",
      "growth",
      3,
      research.prospect,
    );
    const appointment = workflowRoute(
      "/dashboard/schedule",
      new URL(next, "https://test.invalid").searchParams,
      true,
    )!;
    expect(appointment.index).toBe(3);
    expect(appointment.steps[2].href).toBe(`/dashboard/outreach/${lead}`);
  });
  it("distinguishes repeated company routes with a bounded step and preserves section anchors", () => {
    const next = workflowHref("/dashboard/company#schedule", "company", 1);
    const parsed = new URL(next, "https://test.invalid");
    expect(parsed.hash).toBe("#schedule");
    expect(
      workflowRoute(parsed.pathname, parsed.searchParams, true)?.index,
    ).toBe(1);
    expect(
      workflowRoute(
        parsed.pathname,
        new URLSearchParams("flow=company&taskStep=999"),
        true,
      )?.index,
    ).toBe(0);
    expect(
      workflowRoute(
        "/dashboard/company",
        new URLSearchParams("flow=company&taskStep=2"),
        true,
      )?.index,
    ).toBe(0);
  });
  it("does not turn a workspace view into an owner capability or accept URL redirects", () => {
    expect(workflowById("studio", false)).toBeUndefined();
    expect(workflowById("https://external.example", true)).toBeUndefined();
    expect(
      workflowRoute(
        "/dashboard/studio",
        new URLSearchParams("flow=studio"),
        false,
      ),
    ).toBeNull();
    expect(
      workflowRoute(
        "/dashboard/schedule",
        new URLSearchParams("prospect=https://external.example"),
        true,
      )?.prospect,
    ).toBeUndefined();
  });
  it("matches production views and safely defaults unknown views", () => {
    expect(
      workflowRoute(
        "/dashboard/studio",
        new URLSearchParams("view=tools"),
        true,
      )?.index,
    ).toBe(2);
    expect(
      workflowRoute(
        "/dashboard/studio",
        new URLSearchParams("view=unknown"),
        true,
      )?.index,
    ).toBe(0);
    expect(workflowRoute("/dashboard", new URLSearchParams(), true)).toBeNull();
  });
});
