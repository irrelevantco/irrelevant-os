import type { NavigationConfig } from "./workspace/blueprint";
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
      { href: "/dashboard", label: "Command center", icon: LayoutDashboard },
      { href: "/dashboard/workflows", label: "Workflows", icon: Workflow },
      { href: "/dashboard/leads", label: "Leads", icon: UsersRound },
      { href: "/dashboard/pipeline", label: "Pipeline", icon: Columns3 },
    ],
  },
  {
    title: "Growth",
    items: [
      { href: "/dashboard/grow", label: "Grow", icon: Sparkles },
      { href: "/dashboard/playbook", label: "Playbook", icon: NotebookPen },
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
  config?: NavigationConfig,
) {
  if (config && owner) return configuredNavigation(config);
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
  if (path === "/dashboard/operations")
    return { group: "Company", label: "Operations" };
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
  return { group: "Workspace", label: "Command center" };
}

export function studioNavigation(workflow: "agency" | "company" | "creator") {
  return [
    {
      title: "Your studio",
      items: [
        { href: "/dashboard", label: "Command center", icon: LayoutDashboard },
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

export const toolCatalog = [
  { id: "replies", href: "/dashboard/replies", label: "Replies", icon: Mail },
  ...workspaceNavigation
    .flatMap((g) => g.items)
    .map((item) => ({
      ...item,
      id: item.href === "/dashboard" ? "overview" : item.href.split("/").pop()!,
    })),
  {
    id: "creator",
    href: "/dashboard/creator",
    label: "Creator profile",
    icon: UserRound,
  },
  {
    id: "people",
    href: "/dashboard/company#people",
    label: "Employees",
    icon: UsersRound,
  },
  {
    id: "shifts",
    href: "/dashboard/company#schedule",
    label: "Planned shifts",
    icon: CalendarDays,
  },
  {
    id: "payroll",
    href: "/dashboard/workspace#payroll",
    label: "Payroll preparation",
    icon: FileSpreadsheet,
  },
  {
    id: "production",
    href: "/dashboard/operations?kind=production",
    label: "Production orders",
    icon: Building2,
  },
  {
    id: "applicants",
    href: "/dashboard/operations?kind=applicants",
    label: "Applicants",
    icon: UsersRound,
  },
  {
    id: "clients",
    href: "/dashboard/operations?kind=clients",
    label: "Staffing clients",
    icon: Building2,
  },
  {
    id: "jobs",
    href: "/dashboard/operations?kind=jobs",
    label: "Service jobs",
    icon: ClipboardCheck,
  },
];
export function configuredNavigation(config: NavigationConfig) {
  const items =
    config.generated ||
    config.items.some((i) => i.id === "playbook") ||
    !config.items.some((i) => i.id === "grow" && i.visible)
      ? config.items
      : [
          ...config.items,
          {
            id: "playbook" as const,
            visible: true,
            pinned: false,
            group: "Growth" as const,
          },
        ];
  const links = items
    .filter(
      (i) => i.visible || ["overview", "settings", "workspace"].includes(i.id),
    )
    .flatMap((i) => {
      if (config.generated && i.id === "payroll") return [];
      const tool = toolCatalog.find((t) => t.id === i.id);
      return tool
        ? [
            {
              ...tool,
              label: i.label || tool.label,
              group: i.group,
              pinned: i.pinned,
            },
          ]
        : [];
    });
  // Recovery routes remain available even after an incomplete configuration.
  for (const id of ["overview", "settings", "workspace"])
    if (!links.some((i) => i.id === id)) {
      const tool = toolCatalog.find((i) => i.id === id)!;
      links.push({ ...tool, group: "Workspace tools", pinned: false });
    }
  return [
    ...(links.some((i) => i.pinned)
      ? [{ title: "Pinned", items: links.filter((i) => i.pinned) }]
      : []),
    ...config.groups.map((g) => ({
      title: g.label,
      items: links.filter((i) => !i.pinned && i.group === g.id),
    })),
  ].filter((g) => g.items.length);
}
