export type WorkflowId =
  "growth" | "drafts" | "studio" | "company" | "review" | "setup";
type Step = { title: string; href: string; detail: string };
type Workflow = {
  id: WorkflowId;
  title: string;
  description: string;
  owner?: boolean;
  steps: Step[];
};
export const WORKFLOWS: Workflow[] = [
  {
    id: "drafts",
    title: "Drafts",
    description:
      "Review evidence, save one invitation, approve its exact message and follow up by phone.",
    steps: [
      {
        title: "Review morning cards",
        href: "/dashboard/playbook",
        detail:
          "Inspect and verify three source-backed audit points. Native templates are not website findings.",
      },
      {
        title: "Save your invitation",
        href: "/dashboard/outreach",
        detail:
          "Edit and save the recipient, subject, body and real sender identity.",
      },
      {
        title: "Approve one message",
        href: "/dashboard/playbook",
        detail:
          "Check the full saved payload and approve one Gmail send. No bulk sending.",
      },
      {
        title: "Work through calls",
        href: "/dashboard/playbook?tab=calls",
        detail: "Record real call outcomes and check off handled calls.",
      },
    ],
  },
  {
    id: "growth",
    title: "Grow the business",
    description:
      "From a contact file to a researched introduction and a real conversation.",
    steps: [
      {
        title: "Collect prospects",
        href: "/dashboard/imports",
        detail: "Preview a CSV, map its fields and confirm the import.",
      },
      {
        title: "Research one business",
        href: "/dashboard/research",
        detail:
          "Record sources, verify observations and request review approval.",
      },
      {
        title: "Prepare an introduction",
        href: "/dashboard/outreach",
        detail: "Personalize and save a draft. Delivery has its own approval.",
      },
      {
        title: "Arrange a conversation",
        href: "/dashboard/schedule",
        detail: "Record an actual agreement before scheduling a meeting.",
      },
      {
        title: "Review the pipeline",
        href: "/dashboard/pipeline",
        detail:
          "Update the lead from what actually happened, then choose the next prospect.",
      },
    ],
  },
  {
    id: "studio",
    title: "Create content",
    owner: true,
    description:
      "Keep one project together through editing, production tools and export on your PC.",
    steps: [
      {
        title: "Choose a project",
        href: "/dashboard/studio?view=projects",
        detail:
          "Create or open a project and add authorized footage on your PC.",
      },
      {
        title: "Edit the story",
        href: "/dashboard/studio?view=editor",
        detail: "Select a project, review captions and choose clip ranges.",
      },
      {
        title: "Refine the media",
        href: "/dashboard/studio?view=tools",
        detail: "Choose a video, audio or conversion tool when needed.",
      },
      {
        title: "Review exports",
        href: "/dashboard/studio?view=queue",
        detail:
          "Inspect actual render jobs and completed output before delivery.",
      },
    ],
  },
  {
    id: "company",
    title: "Run the company",
    owner: true,
    description:
      "Organize people and planned work while keeping your existing payroll provider.",
    steps: [
      {
        title: "Add people",
        href: "/dashboard/company#people",
        detail: "Keep work names and employee codes in this workspace.",
      },
      {
        title: "Plan shifts",
        href: "/dashboard/company#schedule",
        detail: "Plan the working day and review conflicts.",
      },
      {
        title: "Prepare payroll records",
        href: "/dashboard/workspace#payroll",
        detail:
          "Review the export and reconcile actual attendance with your provider. This does not run payroll.",
      },
      {
        title: "Review company work",
        href: "/dashboard/company",
        detail:
          "Return to people and scheduled shifts; update the plan as work changes.",
      },
    ],
  },
  {
    id: "review",
    title: "Review a business",
    owner: true,
    description:
      "Turn authorized research into an approved business report and useful internal feedback.",
    steps: [
      {
        title: "Choose an audit",
        href: "/dashboard/audits",
        detail:
          "Open an existing business audit or start one from a real prospect.",
      },
      {
        title: "Build the review",
        href: "/dashboard/audits/new",
        detail:
          "Record findings and evidence. Estimates and assumptions stay labelled.",
      },
      {
        title: "Review demand",
        href: "/dashboard/demand",
        detail: "Use only authorized feedback from this organization.",
      },
      {
        title: "Plan the next conversation",
        href: "/dashboard/grow",
        detail:
          "Return to the growth workflow. Report approval is separate from permission to send.",
      },
    ],
  },
  {
    id: "setup",
    title: "Set up the workspace",
    description:
      "Choose your working mode, connect services and find account or phone settings.",
    steps: [
      {
        title: "Choose how you work",
        href: "/dashboard/workspace",
        detail:
          "Set your Agency, Company or Creator presentation without changing permissions.",
      },
      {
        title: "Connect services",
        href: "/dashboard/connections",
        detail:
          "Connect Google when needed. Connection alone never enables sending.",
      },
      {
        title: "Set up your Agent",
        href: "/dashboard/agents?panel=settings",
        detail:
          "Open Agent settings to choose a provider and save explicit memory notes.",
      },
      {
        title: "Manage account & devices",
        href: "/dashboard/settings",
        detail:
          "Find workspace identity, the PC connection, phone installation and separate workspaces.",
      },
    ],
  },
];
export function workflowById(id: string | null | undefined, owner: boolean) {
  return WORKFLOWS.find((w) => w.id === id && (!w.owner || owner));
}
export function workflowHref(
  href: string,
  flow: WorkflowId,
  step?: number,
  prospect?: string,
) {
  const url = new URL(href, "https://workspace.invalid");
  url.searchParams.set("flow", flow);
  if (step !== undefined) url.searchParams.set("taskStep", String(step));
  if (flow === "growth" && prospect) url.searchParams.set("prospect", prospect);
  return url.pathname + url.search + url.hash;
}
export function workflowRoute(
  path: string,
  query: URLSearchParams,
  owner: boolean,
) {
  const requested = workflowById(query.get("flow"), owner);
  const inferred = path.startsWith("/dashboard/studio")
    ? "studio"
    : path.startsWith("/dashboard/audits") ||
        path.startsWith("/dashboard/demand")
      ? "review"
      : path.startsWith("/dashboard/company")
        ? "company"
        : [
              "/dashboard/settings",
              "/dashboard/workspace",
              "/dashboard/connections",
            ].includes(path)
          ? "setup"
          : /^\/dashboard\/(imports|research|outreach|schedule|pipeline|leads)(\/|$)/.test(
                path,
              )
            ? "growth"
            : null;
  const flow = requested ?? workflowById(inferred, owner);
  if (!flow) return null;
  const match =
    /^\/dashboard\/(research|outreach|leads)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(
      path,
    );
  const carried = query.get("prospect");
  const prospect =
    match?.[2] ??
    (carried &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      carried,
    )
      ? carried
      : undefined);
  const steps = flow.steps.map((s) => ({ ...s }));
  if (flow.id === "growth" && prospect) {
    steps[1].href = `/dashboard/research/${prospect}`;
    steps[2].href = `/dashboard/outreach/${prospect}`;
  }
  let index = steps.findIndex(
    (s) => new URL(s.href, "https://workspace.invalid").pathname === path,
  );
  if (flow.id === "growth") {
    if (/^\/dashboard\/(research|leads)\//.test(path)) index = 1;
    if (path.startsWith("/dashboard/outreach/")) index = 2;
    if (path.startsWith("/dashboard/imports/")) index = 0;
  }
  if (flow.id === "studio") {
    const view = query.get("view") ?? "projects";
    index = ["projects", "editor", "tools", "queue"].indexOf(view);
    if (index < 0) index = 0;
  }
  if (flow.id === "review" && /^\/dashboard\/audits\/[^/]+/.test(path)) {
    index = 1;
    if (!path.endsWith("/new")) steps[1].href = path.replace(/\/report$/, "");
  }
  const chosen = query.get("taskStep");
  if (flow.id !== "studio" && chosen !== null && /^[0-9]$/.test(chosen)) {
    const position = Number(chosen);
    if (
      steps[position] &&
      new URL(steps[position].href, "https://workspace.invalid").pathname ===
        path
    )
      index = position;
  }
  if (index < 0) return null;
  return { flow, steps, index, prospect };
}
