import {
  GROUP_IDS,
  type Blueprint,
  type ToolId,
  type NavigationConfig,
} from "./blueprint";
export const focusLabels = {
  growth: "Leads",
  content: "Content",
  team: "Team",
  production: "Production",
  recruiting: "Clients",
} as const;
const sales = ["leads", "pipeline", "replies", "schedule", "studio"] as const;
const base = {
  agency: sales,
  service: sales,
  manufacturing: ["production", "people", "shifts", "schedule", "imports"],
  creator: ["studio", "schedule", "replies"],
  staffing: ["applicants", "people", "shifts", "schedule"],
} as const;
const extend = {
  growth: ["leads", "pipeline"],
  content: ["studio"],
  team: ["people", "shifts"],
  production: ["production", "imports"],
  recruiting: ["clients"],
} as const;
export const morning = {
  agency: "Review drafts and follow-up calls",
  service: "Review drafts and follow-up calls",
  manufacturing: "Review production orders and plan shifts",
  creator: "Review content projects on your PC",
  staffing: "Follow up with applicants",
};
export function startingGoals(p: Blueprint["preset"]): Blueprint["goals"] {
  return [
    p === "manufacturing"
      ? "production"
      : p === "creator"
        ? "content"
        : p === "staffing"
          ? "team"
          : "growth",
  ];
}
export function generateNavigation({
  preset,
  goals,
  team_size,
}: Pick<Blueprint, "preset" | "goals" | "team_size">): NavigationConfig {
  const ids = new Set<ToolId>(["overview", "playbook", ...base[preset]]);
  for (const goal of Object.keys(extend) as (keyof typeof extend)[])
    if (goals.includes(goal)) for (const id of extend[goal]) ids.add(id);
  if (team_size !== "solo") {
    ids.add("people");
    ids.add("shifts");
  }
  ids.add("connections");
  const labels: Partial<Record<ToolId, string>> = {
    overview: "Command",
    playbook: "Morning 25",
    production: "Production",
    shifts: "Shifts",
    clients: "Clients",
    schedule: "Schedule",
  };
  return {
    generated: 2,
    groups: GROUP_IDS.map((id) => ({ id, label: id })),
    items: Array.from(ids, (id) => ({
      id,
      label: labels[id],
      visible: true,
      pinned: false,
      group: "Workspace",
    })),
  };
}
