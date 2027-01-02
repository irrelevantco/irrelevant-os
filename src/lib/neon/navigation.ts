export const sections = {
  command: "Command center",
  offer: "Offer builder",
  prep: "Call prep",
  maps: "Lead maps",
  files: "Files",
  worker: "PC Worker",
  payroll: "Payroll",
  production: "Production orders",
  applicants: "Applicants",
  clients: "Clients",
  jobs: "Jobs",
  playbook: "Playbook",
  leads: "Leads",
  pipeline: "Pipeline",
  schedule: "Calls & meetings",
  studio: "Studio & assets",
  connections: "Connections",
  settings: "Settings",
  workspace: "Workspace",
  onboarding: "Setup & custom tabs",
  trash: "Lead trash",
  operator: "Operator",
  roadmap: "Roadmap",
  requests: "Website requests",
  notifications: "Notifications",
  outreach: "Outreach drafts",
  replies: "Replies & warm leads",
  research: "Research",
  imports: "Imports",
  workflows: "Workflows",
  agents: "iR Agent",
  activity: "Activity",
  audits: "Business audits",
  company: "Company",
  creator: "Creator",
  demand: "Demand",
  engine: "Acquisition engine",
  grow: "Growth",
  operations: "Operations",
  converter: "Converter",
  unavailable: "Workspace tool",
} as const;
export type View = keyof typeof sections;
export const views = Object.keys(sections) as [View, ...View[]];
export function access(view: View, owner: boolean, operator: boolean) {
  if (view === "offer" || view === "jobs" || view === "production")
    return owner && operator;
  if (view === "roadmap" || view === "operator" || view === "clients")
    return owner && operator;
  if (view === "requests" || view === "notifications" || view === "files")
    return owner;
  if (view === "trash" || view === "company" || view === "replies")
    return owner;
  if (availability(view) === "Pending")
    return view !== "unavailable" && owner && operator;
  return view !== "unavailable";
}
export function availability(view: View) {
  switch (view) {
    case "jobs":
    case "production":
    case "operator":
    case "requests":
    case "clients":
    case "files":
    case "roadmap":
    case "command":
    case "leads":
    case "pipeline":
    case "playbook":
    case "trash":
    case "offer":
    case "prep":
    case "research":
    case "grow":
    case "replies":
    case "workflows":
    case "schedule":
    case "outreach":
    case "activity":
    case "company":
      return "";
    case "notifications":
    case "studio":
      return "Preview";
    case "workspace":
    case "settings":
    case "onboarding":
      return "Setup";
    default:
      return "Pending";
  }
}

export const groups = [
  ["Quick access", ["playbook", "workflows", "replies"]],
  ["Pinned", ["command", "leads", "pipeline"]],
  [
    "Workspace",
    ["schedule", "grow", "audits", "research", "company", "activity", "trash"],
  ],
  ["Automation", ["agents", "engine", "studio", "outreach"]],
  [
    "Workspace tools",
    [
      "offer",
      "prep",
      "maps",
      "files",
      "settings",
      "connections",
      "worker",
      "imports",
      "creator",
      "demand",
      "operations",
      "converter",
      "notifications",
    ],
  ],
  ["Team", ["payroll", "production", "applicants", "clients", "jobs"]],
  [
    "Administration",
    ["operator", "requests", "onboarding", "workspace", "roadmap"],
  ],
] as const satisfies readonly (readonly [string, readonly View[]])[];

export function railVisible(view: View, owner: boolean, operator: boolean) {
  return availability(view) !== "Pending" && access(view, owner, operator);
}

export function roadmapStatus(view: View) {
  const status = availability(view);
  return status === "Pending"
    ? "Planned"
    : status === "Preview"
      ? "In progress"
      : "Available";
}
