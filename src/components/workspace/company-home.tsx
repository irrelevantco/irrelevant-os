import { Recap } from "@/components/workspace/recap";
import Link from "next/link";
import { requireContext } from "@/lib/context";
import { type Blueprint, PRESETS, INDUSTRIES } from "@/lib/workspace/blueprint";
import { PageHeading } from "@/components/page-heading";
import { Card } from "@/components/ui/card";
import { missingDatabaseMigration } from "@/lib/database-failure";
import { DatabaseUpdate } from "@/components/database-update";
export async function CompanyHome({ blueprint: b }: { blueprint: Blueprint }) {
  const { db, organization } = await requireContext();
  const modules = [
    ...(b.preset === "service"
      ? [
          {
            title: "Service jobs",
            table: "service_jobs" as const,
            href: "/dashboard/operations?kind=jobs",
            detail: "Plan a customer job or service visit.",
          },
        ]
      : []),
    ...(b.goals.includes("production")
      ? [
          {
            title: "Production orders",
            table: "production_orders" as const,
            href: "/dashboard/operations?kind=production",
            detail: "Set a work center, planned date and quantity.",
          },
        ]
      : []),
    ...(b.goals.includes("recruiting")
      ? [
          {
            title: "Applicants",
            table: "staffing_applicants" as const,
            href: "/dashboard/operations?kind=applicants",
            detail: "Record an applicant and your team's next step.",
          },
          {
            title: "Staffing clients",
            table: "staffing_clients" as const,
            href: "/dashboard/operations?kind=clients",
            detail: "Organize companies you staff for.",
          },
        ]
      : []),
    ...(b.goals.includes("team")
      ? [
          {
            title: "Employees",
            table: "company_employees" as const,
            href: "/dashboard/company#people",
            detail: "Add work names, codes and planned shifts.",
          },
        ]
      : []),
  ];
  const counts = await Promise.all(
    modules.map((m) =>
      db
        .from(m.table)
        .select("id", { count: "exact", head: true })
        .eq("organization_id", organization.id),
    ),
  );
  if (counts.some((r) => missingDatabaseMigration(r.error)))
    return <DatabaseUpdate />;
  if (counts.some((r) => r.error))
    throw Error("Could not load company overview.");
  return (
    <>
      <PageHeading
        eyebrow={`${PRESETS[b.preset].label} / ${INDUSTRIES[b.industry]}`}
        title="Your work, in one place."
        description="Choose the next task. Your company setup keeps the relevant tools close."
        action={
          <Link className="workflow-bubble" href="/dashboard/workspace">
            Change my setup
          </Link>
        }
      />
      <Recap
        chapters={[
          ...modules.map((m, i) => ({
            label: m.title,
            count: counts[i].count,
            detail: m.detail,
            href: m.href,
            action: "Open " + m.title.toLowerCase(),
          })),
          ...(b.goals.includes("growth")
            ? [
                {
                  label: "Growth",
                  detail: "Research customers and prepare outreach.",
                  href: "/dashboard/grow",
                  action: "Open Grow",
                },
              ]
            : []),
          ...(b.goals.includes("content")
            ? [
                {
                  label: "Studio",
                  detail: "Prepare a project and review your exports.",
                  href: "/dashboard/studio",
                  action: "Open Studio",
                },
              ]
            : []),
          {
            label: "Workspace",
            detail: "Choose your tools, shortcuts and guidance.",
            href: "/dashboard/workspace#customize",
            action: "Customize workspace",
          },
        ]}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {modules.map((m, i) => (
          <Link href={m.href} key={m.title}>
            <Card className="h-full p-6">
              <p className="text-sm text-muted-foreground">{m.title}</p>
              <p className="my-4 text-4xl tabular-nums">
                {counts[i].count ?? 0}
              </p>
              <p className="text-sm text-muted-foreground">{m.detail}</p>
              <span className="mt-5 inline-block text-sm text-primary">
                Open →
              </span>
            </Card>
          </Link>
        ))}
        {b.goals.includes("growth") && (
          <Link href="/dashboard/grow">
            <Card className="h-full p-6">
              <h2 className="font-semibold">Customer growth</h2>
              <p className="my-4 text-sm text-muted-foreground">
                Research customers, prepare outreach and review your pipeline.
              </p>
              <span className="text-primary">Open Grow →</span>
            </Card>
          </Link>
        )}
        {b.goals.includes("content") && (
          <Link href="/dashboard/studio">
            <Card className="h-full p-6">
              <h2 className="font-semibold">Content Studio</h2>
              <p className="my-4 text-sm text-muted-foreground">
                Create a project, edit on your PC and review exports.
              </p>
              <span className="text-primary">Open Studio →</span>
            </Card>
          </Link>
        )}
      </div>
      {b.tips && (
        <Card className="mt-6 space-y-3 p-6">
          <h2 className="font-semibold">A simple daily rhythm</h2>
          <ol className="list-inside list-decimal space-y-3 text-sm text-muted-foreground">
            <li>Open one of your tools above and add the first real record.</li>
            <li>Review its details and update the status as work happens.</li>
            <li>
              Return here to choose the next task. Use Customize to keep
              favorite tools pinned.
            </li>
          </ol>
          <p className="text-xs text-muted-foreground">
            Planned work is not verified attendance, production output, payroll
            or revenue.
          </p>
        </Card>
      )}
      <Link
        className="workflow-bubble mt-6"
        href="/dashboard/workspace#customize"
      >
        Customize tabs, pins and guidance →
      </Link>
    </>
  );
}
