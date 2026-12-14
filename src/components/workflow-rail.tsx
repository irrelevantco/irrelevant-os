"use client";
import { createContext, useContext, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Route } from "lucide-react";
import { workflowHref, workflowRoute } from "@/lib/workflows";
const OwnerContext = createContext<boolean | null>(null);
export function WorkflowProvider({
  owner,
  children,
}: {
  owner: boolean;
  children: ReactNode;
}) {
  return (
    <OwnerContext.Provider value={owner}>{children}</OwnerContext.Provider>
  );
}
export function WorkflowRail() {
  const owner = useContext(OwnerContext);
  const path = usePathname();
  const query = useSearchParams();
  if (owner === null) return null;
  const route = workflowRoute(
    path,
    new URLSearchParams(query.toString()),
    owner,
  );
  if (!route) return null;
  const { flow, steps, index, prospect } = route;
  const previous = steps[index - 1],
    next = steps[index + 1];
  return (
    <nav
      aria-label="Guided task path"
      className="workflow-rail glass-surface mb-6"
    >
      <div className="min-w-0">
        <Link
          href={`/dashboard/workflows?flow=${flow.id}`}
          className="workflow-rail-title"
        >
          <Route size={14} aria-hidden="true" />
          {flow.title}
        </Link>
        <p className="mt-1 text-xs text-muted-foreground">
          Step {index + 1} of {steps.length} ·{" "}
          <span className="text-foreground">{steps[index].title}</span>
        </p>
      </div>
      <p className="workflow-save-note">
        Navigation only · save form changes before continuing.
      </p>
      <div className="workflow-rail-actions">
        <Link
          href={
            previous
              ? workflowHref(previous.href, flow.id, index - 1, prospect)
              : `/dashboard/workflows?flow=${flow.id}`
          }
          className="workflow-back"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          {previous ? "Previous step" : "Choose task"}
        </Link>
        <Link
          href={
            next
              ? workflowHref(next.href, flow.id, index + 1, prospect)
              : `/dashboard/workflows?flow=${flow.id}`
          }
          className="workflow-forward"
        >
          {next ? `Next: ${next.title}` : "Back to workflow"}
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
    </nav>
  );
}
