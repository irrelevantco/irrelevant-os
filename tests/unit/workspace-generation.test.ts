import { expect, it } from "vitest";
import {
  generateNavigation,
  startingGoals,
} from "../../src/lib/workspace/generate";
import {
  navigationSchema,
  defaultNavigation,
  type Blueprint,
} from "../../src/lib/workspace/blueprint";
import { configuredNavigation } from "../../src/lib/workspace-navigation";
const growth =
  "Command|Morning 25|Leads|Pipeline|Replies|Schedule|Studio|Connections";
const expected = {
  agency: growth,
  service: growth,
  creator: "Command|Morning 25|Studio|Schedule|Replies|Connections",
  manufacturing:
    "Command|Morning 25|Production|Employees|Shifts|Schedule|Imports|Connections",
  staffing:
    "Command|Morning 25|Applicants|Employees|Shifts|Schedule|Connections",
};
for (const preset of Object.keys(expected) as Blueprint["preset"][]) {
  it("assembles only " + preset + " modules plus recovery links", () => {
    const nav = navigationSchema.parse(
      generateNavigation({
        preset,
        goals: startingGoals(preset),
        team_size: "solo",
      }),
    );
    expect(nav.items.every((i) => i.visible)).toBe(true);
    expect(
      configuredNavigation(nav)
        .flatMap((g) => g.items.map((i) => i.label))
        .join("|"),
    ).toBe(expected[preset] + "|Settings|Workspace");
  });
}
it("deduplicates team and focus additions independent of selection order", () => {
  const build = (goals: Blueprint["goals"]) =>
    generateNavigation({ preset: "creator", team_size: "2-10", goals });
  const nav = build(["production", "growth", "recruiting"]);
  expect(nav).toEqual(build(["growth", "recruiting", "team", "production"]));
  expect(nav.items.map((i) => i.id)).toEqual([
    "overview",
    "playbook",
    "studio",
    "schedule",
    "replies",
    "leads",
    "pipeline",
    "people",
    "shifts",
    "production",
    "imports",
    "clients",
    "connections",
  ]);
});
it("retains manual order, names and hidden choices after serialization", () => {
  const nav = generateNavigation({
    preset: "agency",
    team_size: "solo",
    goals: ["growth"],
  });
  nav.items[2].visible = false;
  nav.items[3].label = "Board";
  nav.items.reverse();
  const saved = navigationSchema.parse(JSON.parse(JSON.stringify(nav)));
  const items = configuredNavigation(saved).flatMap((g) => g.items);
  expect(items[0].label).toBe("Connections");
  expect(items.some((t) => t.label === "Board")).toBe(true);
  expect(items.some((t) => t.href === "/dashboard/leads")).toBe(false);
  expect(
    navigationSchema.parse(defaultNavigation(["growth"], "agency")).generated,
  ).toBeUndefined();
});
