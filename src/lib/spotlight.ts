export const RESEARCH_STAGES = ["Discovered", "Researching"] as const;
import { STATUSES } from "./domain";
export type SpotlightCounts = Record<string, number>;
export function spotlightTasks(
  counts: SpotlightCounts,
  projects: number | null,
) {
  const count = (...statuses: string[]) =>
    statuses.reduce((sum, s) => sum + (counts[s] ?? 0), 0);
  return [
    {
      title: "Research",
      href: "/dashboard/research",
      count: count(...RESEARCH_STAGES),
      unit: "Discovered / Researching leads",
      description:
        "Research public sources and record an observation before verifying it.",
    },
    {
      title: "Outreach drafts",
      href: "/dashboard/outreach",
      count: count("Ready for Outreach"),
      unit: "Ready for Outreach leads",
      description:
        "Choose a Spotlight template, personalize it and save a draft for separate review.",
    },
    {
      title: "Calls & meetings",
      href: "/dashboard/schedule",
      count: count("Meeting Scheduled"),
      unit: "Meeting Scheduled leads",
      description:
        "Record actual agreement and follow-ups. No invitation is sent by opening this step.",
    },
    {
      title: "Studio",
      href: "/dashboard/studio",
      count: projects,
      unit: "synced project labels",
      description:
        "Prepare and edit authorized content on your PC. A project label does not prove filming or delivery.",
    },
    {
      title: "Audits / Offer",
      href: "/dashboard/audits",
      count: count("Audit Delivered", "Proposal Sent"),
      unit: "Audit Delivered / Proposal Sent leads",
      description:
        "Listen to their goals, review sourced findings and agree on scope before quoting.",
    },
  ];
}
export function spotlightStages(counts: SpotlightCounts) {
  return STATUSES.map((status) => ({ status, count: counts[status] ?? 0 }));
}
