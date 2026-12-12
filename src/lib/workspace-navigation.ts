import type { WorkspaceKind } from "./creator/fields";
import {
  Activity,
  Clapperboard,
  Building2,
  Sparkles,
  ClipboardCheck,
  ChartNoAxesCombined,
  CalendarDays,
  Columns3,
  FileInput,
  FileSpreadsheet,
  LayoutDashboard,
  Mail,
  NotebookPen,
  Plug,
  Settings2,
  UsersRound,
  Workflow,
  UserRound,
} from "lucide-react";

export const workspaceNavigation = [
  {
    title: "Workspace",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/dashboard/workflows", label: "Workflows", icon: Workflow },
      { href: "/dashboard/leads", label: "Leads", icon: UsersRound },
      { href: "/dashboard/pipeline", label: "Pipeline", icon: Columns3 },
    ],
  },
  {
    title: "Growth",
    items: [
      { href: "/dashboard/grow", label: "Grow", icon: Sparkles },
      {
        href: "/dashboard/audits",
        label: "Business audits",
        icon: ClipboardCheck,
      },
      {
        href: "/dashboard/demand",
        label: "Market demand",
        icon: ChartNoAxesCombined,
      },
      { href: "/dashboard/research", label: "Research", icon: NotebookPen },
      { href: "/dashboard/outreach", label: "Outreach drafts", icon: Mail },
      {
        href: "/dashboard/schedule",
        label: "Calls & meetings",
        icon: CalendarDays,
      },
      { href: "/dashboard/studio", label: "Studio", icon: Clapperboard },
    ],
  },
  {
    title: "Automation",
    items: [
      { href: "/dashboard/agents", label: "iR Agent", icon: Workflow },
      {
        href: "/dashboard/engine",
        label: "Acquisition engine",
        icon: Activity,
      },
    ],
  },
  {
    title: "Workspace tools",
    items: [
      { href: "/dashboard/company", label: "Company", icon: Building2 },
      {
        href: "/dashboard/workspace",
        label: "Workspace",
        icon: Settings2,
      },
      { href: "/dashboard/imports", label: "Imports", icon: FileInput },
      {
        href: "/dashboard/converter",
        label: "Data converter",
        icon: FileSpreadsheet,
      },
      { href: "/dashboard/connections", label: "Connections", icon: Plug },
      { href: "/dashboard/activity", label: "Activity", icon: Activity },
      { href: "/dashboard/settings", label: "Settings", icon: Settings2 },
    ],
  },
];

export function navigationForWorkspace(
  kind: WorkspaceKind,
  owner: boolean,
  workflow: "agency" | "company" | "creator" = "agency",
) {
  const navigation =
    workflow === "company"
      ? workspaceNavigation.map((group) => ({
          ...group,
          items:
            group.title === "Workspace"
              ? [
                  ...group.items,
                  {
                    href: "/dashboard/company#people",
                    label: "People",
                    icon: UsersRound,
                  },
                  {
                    href: "/dashboard/company#schedule",
                    label: "Schedule",
                    icon: CalendarDays,
                  },
                ]
              : group.items.filter(
                  (item) => item.href !== "/dashboard/company",
                ),
        }))
      : workspaceNavigation;
  if (kind !== "creator" || !owner) return navigation;
  return [
    {
      ...navigation[0],
      items: [
        navigation[0].items[0],
        {
          href: "/dashboard/creator",
          label: "Creator profile",
          icon: UserRound,
        },
        ...navigation[0].items.slice(1),
      ],
    },
    ...navigation.slice(1),
  ];
}
export function workspaceLocation(path: string) {
  for (const [slug, label] of [
    ["studio", "Studio"],
    ["company", "Company operations"],
    ["workspace", "Workspace setup"],
  ]) {
    if (path === `/dashboard/${slug}` || path.startsWith(`/dashboard/${slug}/`))
      return { group: "Studio", label };
  }
  if (path === "/dashboard/creator" || path.startsWith("/dashboard/creator/"))
    return { group: "Creator", label: "Creator profile" };
  for (const group of workspaceNavigation) {
    const item = group.items.find((item) =>
      item.href === "/dashboard"
        ? path === item.href
        : path === item.href || path.startsWith(`${item.href}/`),
    );
    if (item) return { group: group.title, label: item.label };
  }
  return { group: "Workspace", label: "Overview" };
}

export function studioNavigation(workflow: "agency" | "company" | "creator") {
  return [
    {
      title: "Your studio",
      items: [
        { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
        ...(workflow === "company"
          ? [
              {
                href: "/dashboard/company#people",
                label: "People",
                icon: UsersRound,
              },
              {
                href: "/dashboard/company#schedule",
                label: "Schedule",
                icon: CalendarDays,
              },
            ]
          : [{ href: "/dashboard/grow", label: "Grow", icon: Sparkles }]),
        { href: "/dashboard/studio", label: "Studio", icon: Clapperboard },
        ...(workflow !== "company"
          ? [
              workflow === "creator"
                ? {
                    href: "/dashboard/creator",
                    label: "Creator profile",
                    icon: UserRound,
                  }
                : {
                    href: "/dashboard/company",
                    label: "Company",
                    icon: Building2,
                  },
            ]
          : []),
        { href: "/dashboard/workspace", label: "Workspace", icon: Settings2 },
      ],
    },
  ];
}
