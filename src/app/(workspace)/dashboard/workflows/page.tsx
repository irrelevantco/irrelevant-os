import { WorkspaceSearch } from "@/components/sidebar";
import Link from "next/link";
import { requireContext } from "@/lib/context";
import { WORKFLOWS, workflowById, workflowHref } from "@/lib/workflows";
import { PageHeading } from "@/components/page-heading";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import {
  MemoryPanel,
  DirectivePanel,
} from "@/components/agent/directive-panel";
import "@/components/agent/directive.css";
export const metadata = { title: "Workflows" };
export default async function Workflows({
  searchParams,
}: {
  searchParams: Promise<{ flow?: string; memory?: string }>;
}) {
  const { role } = await requireContext();
  const query = await searchParams;
  const selected = workflowById(query.flow, role === "owner");
  const branches = [
    { id: "growth", title: "Leads" },
    { id: "drafts", title: "Drafts" },
    { id: "studio", title: "Content" },
    { id: "review", title: "Growth" },
  ];
  return (
    <div className="directive-workflows">
      <PageHeading
        chapters={
          selected
            ? selected.steps.map((step, i) => ({
                label: step.title,
                detail: step.detail,
                href: workflowHref(step.href, selected.id, i),
                action: "Open step",
              }))
            : branches
                .filter(
                  (b) =>
                    role === "owner" ||
                    !WORKFLOWS.find((w) => w.id === b.id)?.owner,
                )
                .map((b) => ({
                  label: b.title,
                  detail: WORKFLOWS.find((w) => w.id === b.id)!.description,
                  href: "/dashboard/workflows?flow=" + b.id,
                  action: "Open workflow",
                }))
        }
        eyebrow="Your workspace / One step at a time"
        title={selected ? selected.title : "Workflows"}
        description={
          selected
            ? selected.description
            : "Choose one task. Follow a short path, branch into a tool when needed and return here."
        }
      />
      <div className="mb-4 md:hidden">
        <WorkspaceSearch workflow="agency" />
      </div>
      {selected ? (
        <>
          <Link
            href="/dashboard/workflows"
            className="inline-flex min-h-11 items-center gap-2 text-sm text-primary"
          >
            <ArrowLeft size={15} />
            All workflows
          </Link>
          <ol
            aria-label={`${selected.title} steps`}
            className="mt-4 grid max-w-4xl gap-3"
          >
            {selected.steps.map((step, index) => (
              <li key={step.href}>
                <Link
                  className="workflow-choice surface-elevated"
                  href={workflowHref(step.href, selected.id, index)}
                >
                  <span className="workflow-choice-number">{index + 1}</span>
                  <span className="min-w-0">
                    <strong>{step.title}</strong>
                    <span className="mt-1 block text-sm leading-6 text-muted-foreground">
                      {step.detail}
                    </span>
                  </span>
                  <ArrowUpRight size={18} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ol>
          <p className="mt-5 max-w-3xl text-xs leading-6 text-muted-foreground">
            These are places to work, not completion badges. Moving to another
            step does not save a form, approve research, send a message or start
            a render. Save your work before leaving.
          </p>
          <details className="workspace-disclosure mt-6 max-w-4xl">
            <summary>Branch into another task</summary>
            <div className="disclosure-body flex flex-wrap gap-2">
              {WORKFLOWS.filter(
                (w) => w.id !== selected.id && (!w.owner || role === "owner"),
              ).map((w) => (
                <Link
                  key={w.id}
                  className="workflow-bubble"
                  href={`/dashboard/workflows?flow=${w.id}`}
                >
                  {w.title}
                </Link>
              ))}
            </div>
          </details>
        </>
      ) : (
        <div className="directive-workflows">
          <div
            className="grid max-w-5xl gap-3 sm:grid-cols-2"
            aria-label="Four workflow branches"
          >
            {branches.map((branch, i) => {
              const flow = WORKFLOWS.find((w) => w.id === branch.id)!;
              return (
                <Link
                  key={flow.id}
                  className="workflow-choice surface-elevated"
                  href={`/dashboard/workflows?flow=${flow.id}`}
                >
                  <span className="workflow-choice-number">0{i + 1}</span>
                  <span className="min-w-0">
                    <strong>{branch.title}</strong>
                    <span className="mt-2 block text-sm leading-6 text-muted-foreground">
                      {flow.description}
                    </span>
                    <span className="mt-3 block text-xs text-primary">
                      {flow.steps.length} steps · Start here →
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
          <h2 id="services">Company &amp; System Services</h2>
          <div className="flex flex-wrap gap-3">
            <Link
              className="workflow-bubble min-h-12"
              href="/dashboard/workflows?flow=company"
            >
              Company &amp; team
            </Link>
            <Link
              className="workflow-bubble min-h-12"
              href="/dashboard/workflows?flow=setup"
            >
              Connections &amp; settings
            </Link>
            <Link
              className="workflow-bubble min-h-12"
              href="/dashboard/workflows?memory=1#memory"
            >
              Memory &amp; Directives
            </Link>
          </div>
          {role === "owner" && (
            <>
              <MemoryPanel open={query.memory === "1"} />
              <details className="directive-memory">
                <summary className="min-h-12">
                  Help me choose a next step
                </summary>
                <DirectivePanel />
              </details>
            </>
          )}
        </div>
      )}
    </div>
  );
}
