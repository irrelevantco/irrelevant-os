export const WORKSPACE_KINDS = ["business", "creator", "agency"] as const;
export type WorkspaceKind = (typeof WORKSPACE_KINDS)[number];
export const CREATOR_FIELDS = [
  { key: "display_name", label: "Display name", limit: 160, rows: 1 },
  {
    key: "creator_name",
    label: "Creator or business name",
    limit: 160,
    rows: 1,
  },
  { key: "bio", label: "Professional bio", limit: 2000, rows: 4 },
  { key: "region", label: "General region", limit: 160, rows: 1 },
  { key: "disciplines", label: "Creative disciplines", limit: 1000, rows: 2 },
  {
    key: "skills",
    label: "Professional skills and services",
    limit: 2000,
    rows: 3,
  },
  {
    key: "experience",
    label: "Experience and credits (self-reported)",
    limit: 2000,
    rows: 3,
  },
  { key: "current_projects", label: "Current projects", limit: 2000, rows: 3 },
  {
    key: "aspirations",
    label: "What are you working toward?",
    limit: 2000,
    rows: 3,
  },
  {
    key: "collaborators",
    label: "Preferred collaborators",
    limit: 1000,
    rows: 2,
  },
  {
    key: "dream_brands",
    label: "Brands and industries of interest",
    limit: 1000,
    rows: 2,
  },
  {
    key: "contact_preferences",
    label: "Contact and booking preferences",
    limit: 1000,
    rows: 2,
  },
  {
    key: "pricing_notes",
    label: "Proposed rates and usage terms",
    limit: 2000,
    rows: 3,
  },
  {
    key: "challenge",
    label: "Biggest professional challenge",
    limit: 2000,
    rows: 3,
  },
  {
    key: "next_milestone",
    label: "Next professional milestone",
    limit: 2000,
    rows: 3,
  },
  {
    key: "weekly_progress",
    label: "Weekly progress notes",
    limit: 2000,
    rows: 3,
  },
] as const;
