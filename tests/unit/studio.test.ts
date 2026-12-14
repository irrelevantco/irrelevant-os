import { describe, it, expect } from "vitest";
import {
  employeeSchema,
  preferencesSchema,
  easternInstant,
  shiftSchema,
  shiftTimes,
} from "../../src/lib/studio/contracts";
import {
  localStudioEnabled,
  studioPath,
  studioQuery,
  studioJSON,
  studioRequestURL,
} from "../../src/lib/studio/policy";
import { studioNavigation } from "../../src/lib/workspace-navigation";
describe("guided Studio contracts", () => {
  it("keeps every workflow at five primary choices", () => {
    for (const workflow of ["agency", "company", "creator"] as const) {
      const items = studioNavigation(workflow)[0].items;
      expect(items).toHaveLength(5);
      expect(items.some((i) => i.label === "Studio")).toBe(true);
    }
    expect(studioNavigation("company")[0].items.map((i) => i.label)).toEqual([
      "Command center",
      "People",
      "Schedule",
      "Studio",
      "Workspace",
    ]);
  });
  it("validates employee contacts and explicit provider configuration", () => {
    expect(
      employeeSchema.safeParse({
        name: " ",
        work_email: "not an email",
        employee_code: "",
        department: "",
        status: "active",
      }).success,
    ).toBe(false);
    expect(
      employeeSchema.parse({
        name: " Ada ",
        work_email: "",
        employee_code: "42",
        department: "Production",
        status: "inactive",
      }).name,
    ).toBe("Ada");
    expect(
      preferencesSchema.safeParse({
        workflow: "admin",
        payroll_provider: "adp_connected",
        payroll_cadence: "weekly",
      }).success,
    ).toBe(false);
  });
  it("converts Eastern seasonal and overnight shifts without a browser timezone", () => {
    expect(easternInstant("2026-11-28T07:00")).toBe("2026-11-28T12:00:00.000Z");
    expect(easternInstant("2026-07-01T07:00")).toBe("2026-07-01T11:00:00.000Z");
    expect(shiftTimes("2026-12-31", "night", "", "")).toEqual({
      starts_at: "2027-01-01T04:00:00.000Z",
      ends_at: "2027-01-01T12:00:00.000Z",
    });
    expect(() => easternInstant("2026-03-08T02:30")).toThrow(
      /ambiguous|does not exist/,
    );
    expect(() => easternInstant("2026-11-01T01:30")).toThrow(/ambiguous/);
    expect(() => easternInstant("2026-02-30T07:00")).toThrow();
    expect(
      shiftSchema.safeParse({
        employee_id: "b571fa41-030b-4bf4-abcb-c03f8f6941d8",
        starts_at: "2026-11-28T12:00:00Z",
        ends_at: "2026-11-28T11:00:00Z",
      }).success,
    ).toBe(false);
  });
  it("keeps cloud rendering disabled even if a browser supplies a loopback name alone", () => {
    expect(localStudioEnabled("127.0.0.1", {})).toBe(false);
    expect(
      localStudioEnabled("studio.onrender.com", { IR_STUDIO_LOCAL: "true" }),
    ).toBe(false);
    expect(
      localStudioEnabled("127.0.0.1", { IRRELEVANT_DESKTOP: "true" }),
    ).toBe(true);
  });
  it("restricts proxy methods, paths, traversal and query targets", () => {
    const id = "a".repeat(32);
    expect(
      studioPath("GET", ["api", "projects", id, "media", "proxy.mp4"]),
    ).toBe(`api/projects/${id}/media/proxy.mp4`);
    expect(studioPath("POST", ["api", "jobs", id, "cancel"])).toContain(
      "cancel",
    );
    for (const path of [
      ["api", "..", "static"],
      ["api", "projects", "../secret"],
      ["https:", "example.com"],
      ["api", "projects", id, "delete"],
    ])
      expect(() => studioPath("GET", path)).toThrow();
    expect(() => studioPath("DELETE", ["api", "projects", id])).toThrow();
    expect(() =>
      studioQuery(new URLSearchParams("target=http://example.com")),
    ).toThrow();
    expect(() => studioQuery(new URLSearchParams("project=foreign"))).toThrow();
    expect(studioQuery(new URLSearchParams("track=true&rev=123"))).toBe(
      "track=true&rev=123",
    );
  });
  it("validates structured editing actions before invoking Python", () => {
    const route = "api/projects/" + "a".repeat(32);
    expect(() =>
      studioJSON("POST", route + "/clips", { title: "bad", start: 3, end: 2 }),
    ).toThrow();
    expect(() =>
      studioJSON("POST", route + "/render", { clips: ["../../secret"] }),
    ).toThrow();
    expect(
      studioJSON("POST", "api/projects", { name: "Fixture" }),
    ).toMatchObject({ name: "Fixture", contentType: "Video" });
    expect(
      studioRequestURL(
        new Request("http://0.0.0.0:3030/api/studio/view", {
          headers: { Host: "127.0.0.1:3030" },
        }),
      ).origin,
    ).toBe("http://127.0.0.1:3030");
  });
});
