import { StaggerContainer, StaggerItem } from "./motion/primitives";
import Link from "next/link";
import type { StudioWorkflow } from "@/lib/studio/contracts";
export function GuidedStart({
  workflow,
  hasLeads,
  hasFollowups,
}: {
  workflow: StudioWorkflow;
  hasLeads: boolean;
  hasFollowups: boolean;
}) {
  const suggested =
    workflow === "company"
      ? ["Plan the team’s day", "/dashboard/company#schedule"]
      : hasFollowups
        ? ["Review follow-ups due", "/dashboard/leads?due=true"]
        : hasLeads
          ? ["Research the next prospect", "/dashboard/research"]
          : ["Import your first prospects", "/dashboard/imports"];
  const choices =
    workflow === "company"
      ? [
          ["People", "/dashboard/company#people"],
          ["Schedule", "/dashboard/company#schedule"],
          ["Payroll setup", "/dashboard/workspace#payroll"],
          ["Create content", "/dashboard/studio"],
        ]
      : [
          ["Grow the business", "/dashboard/grow"],
          ["Create content", "/dashboard/studio"],
          ["Manage the team", "/dashboard/company"],
          ["Set up my workspace", "/dashboard/workspace"],
        ];
  return (
    <section
      aria-label="Your next move"
      className="mb-8 rounded-xl border border-primary/20 bg-primary/[.035] p-5 md:p-6"
    >
      <p className="eyebrow text-primary">Your studio / {workflow}</p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-xl font-semibold">
          What would you like to move forward?
        </h2>
        <Link href={suggested[1]} className="text-sm text-primary underline">
          Suggested: {suggested[0]} →
        </Link>
      </div>
      <StaggerContainer className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {choices.map(([label, href]) => (
          <StaggerItem key={href}>
            <Link
              href={href}
              className="studio-action-link block rounded-lg border border-primary/20 bg-background px-4 py-4 text-sm hover:border-primary hover:bg-primary/10"
            >
              {label} <span className="studio-arrow">→</span>
            </Link>
          </StaggerItem>
        ))}
      </StaggerContainer>
    </section>
  );
}
