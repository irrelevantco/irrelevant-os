export const sections = {
  command: "Command",
  playbook: "Playbook",
  leads: "Leads",
  pipeline: "Pipeline",
  schedule: "Schedule",
  studio: "Studio & assets",
  connections: "Connections",
  settings: "Settings",
  workspace: "Workspace",
  onboarding: "Setup & custom tabs",
  trash: "Lead trash",
  operator: "Operator",
  requests: "Website requests",
  notifications: "Notifications",
  outreach: "Outreach",
  replies: "Replies & warm leads",
  research: "Research",
  imports: "Imports",
  workflows: "Workflows",
  agents: "Agents",
  activity: "Activity",
  audits: "Audits",
  company: "Company",
  creator: "Creator",
  demand: "Demand",
  engine: "Engine",
  grow: "Growth",
  operations: "Operations",
  converter: "Converter",
  unavailable: "Workspace tool",
} as const;
export type View = keyof typeof sections;
export const views = Object.keys(sections) as [View, ...View[]];
export function access(view: View, owner: boolean, operator: boolean) {
  if (view === "trash" || view === "company") return owner;
  if (view === "operator" || view === "requests") return owner && operator;
  return view !== "unavailable";
}
export function availability(view: View) {
  switch (view) {
    case "command":
    case "leads":
    case "pipeline":
    case "playbook":
    case "trash":
      return "";
    case "workflows":
    case "studio":
    case "schedule":
    case "workspace":
    case "settings":
    case "onboarding":
    case "outreach":
    case "activity":
    case "company":
      return "View only";
    default:
      return "Pending";
  }
}
