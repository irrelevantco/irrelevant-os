import { GeneratedCommand } from "@/components/workspace/generated-command";
import { Recap } from "@/components/workspace/recap";
import { workspaceBlueprint } from "@/lib/workspace/data";
import { CompanyHome } from "@/components/workspace/company-home";
import { StudioGallery } from "@/components/studio/gallery";
import { studioPreferences } from "@/lib/studio/data";
import { requireContext } from "@/lib/context";
import { LiveMetrics } from "@/components/acquisition/live-metrics";
import { DatabaseUpdate } from "@/components/database-update";
import { missingDatabaseMigration } from "@/lib/database-failure";
import { z } from "zod";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, CalendarDays } from "lucide-react";
import { getLeads, getSummary } from "@/lib/data";
import { spotlightSnapshot } from "@/lib/spotlight-data";
import { SpotlightQueue } from "@/components/spotlight-queue";
import { PageHeading } from "@/components/page-heading";
import { Card } from "@/components/ui/card";
import { LeadsTable } from "@/components/leads-table";
import { BusinessInsightSummary } from "@/components/business-audits/summary";
import { InventoryCard } from "@/components/engine/inventory";
export const metadata = { title: "Command center" };
export default async function Dashboard() {
  const { db, organization, role } = await requireContext();
  const { blueprint } = await workspaceBlueprint();
  if (blueprint?.navigation.generated)
    return <GeneratedCommand blueprint={blueprint} name={organization.name} />;
  if (blueprint && blueprint.preset !== "agency")
    return <CompanyHome blueprint={blueprint} />;
  const [setup, summary, recent, due, sales] = await Promise.all([
    studioPreferences(),
    getSummary(),
    getLeads({ limit: 5 }),
    getLeads({ limit: 4, due: true }),
    db.rpc("acquisition_state", {
      org: organization.id,
      payload: { metrics_only: true },
    }),
  ]);
  const spotlight = await spotlightSnapshot(summary);
  const day = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "America/New_York",
  }).format(new Date());
  if (missingDatabaseMigration(sales.error)) return <DatabaseUpdate />;
  if (sales.error) throw Error("Could not load appointment metrics.");
  const salesMetrics = z
    .object({
      meeting_value_cents: z.number(),
      meetings_without_estimate: z.number(),
    })
    .parse(sales.data);
  return (
    <>
      <PageHeading eyebrow={`Your workspace / ${day}`} title="Command center" />
      <Recap
        featured
        chapters={[
          {
            label: "Leads",
            count: summary.total,
            detail: "Businesses in your pipeline",
            href: "/dashboard/leads",
            action: summary.total ? "Explore leads" : "Open leads",
          },
          {
            label: "Drafts",
            count: summary.by_status["Ready for Outreach"] ?? 0,
            detail: "Leads ready for outreach",
            href:
              role === "owner" ? "/dashboard/playbook" : "/dashboard/outreach",
            action: role === "owner" ? "Open Playbook" : "Open outreach",
          },
          {
            label: "Follow-ups",
            count: summary.follow_ups_due,
            detail: "Follow-ups due today or earlier",
            href: "/dashboard/leads?due=1",
            action: "Review queue",
          },
          ...(role === "owner"
            ? [
                {
                  label: "Content",
                  count: spotlight.tasks.find(
                    (t) => t.href === "/dashboard/studio",
                  )?.count,
                  detail: "Synced Studio projects",
                  href: "/dashboard/studio",
                  action: "Open Studio",
                },
                {
                  label: "Growth",
                  count: summary.qualified,
                  detail: "Opportunities from qualified through won",
                  href: "/dashboard/workflows?flow=review",
                  action: "Review a business",
                },
              ]
            : []),
          {
            label: "Workflows",
            detail: "Choose a task and follow it step by step.",
            href: "/dashboard/workflows",
            action: "View workflows",
          },
        ]}
      />
      <LiveMetrics
        initial={{
          organization_id: organization.id,
          crm: summary,
          sales: salesMetrics,
        }}
      />
      {!blueprint && (
        <Card className="mb-6 p-5">
          <Link
            className="text-primary underline"
            href="/dashboard/workspace?setup=welcome"
          >
            Set up this workspace for your kind of business →
          </Link>
          <p className="mt-2 text-sm text-muted-foreground">
            Answer a few questions to choose your tools, pins and guidance.
          </p>
        </Card>
      )}
      <div className="mb-7 grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <SpotlightQueue snapshot={spotlight} />
        <Card className="flex flex-col">
          <div className="flex items-center justify-between border-b border-border px-5 py-5">
            <div>
              <p className="eyebrow text-muted-foreground">
                Keep things moving
              </p>
              <h2 className="mt-1.5 text-base font-medium">
                Your follow-ups · up to 4
              </h2>
            </div>
            <CalendarDays className="size-4 text-primary" strokeWidth={1.5} />
          </div>
          {due.leads.length ? (
            <div className="divide-y divide-border">
              {due.leads.map((l) => (
                <Link
                  key={l.id}
                  href={`/dashboard/leads/${l.id}`}
                  className="flex items-center justify-between gap-3 px-5 py-4 hover:bg-secondary/40"
                >
                  <div>
                    <p className="text-sm font-medium">{l.business.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {l.next_follow_up} · {l.status}
                    </p>
                  </div>
                  <ArrowUpRight className="size-4 text-muted-foreground" />
                </Link>
              ))}
            </div>
          ) : (
            <div className="m-auto flex flex-col items-center px-7 py-9 text-center">
              <div className="mb-5 flex size-16 items-center justify-center rounded-full border border-dashed border-primary/35">
                <CalendarDays
                  className="size-6 text-primary/70"
                  strokeWidth={1}
                />
              </div>
              <p className="editorial text-2xl">A little breathing room.</p>
              <p className="mt-3 max-w-56 text-xs leading-5 text-muted-foreground">
                No follow-ups due. Schedule your next action on any lead to keep
                the momentum going.
              </p>
            </div>
          )}
          <Link
            href="/dashboard/leads?due=1"
            className="mt-auto flex items-center justify-between border-t border-border px-5 py-4 text-xs text-muted-foreground hover:text-primary"
          >
            View follow-up queue
            <ArrowRight className="size-3.5" />
          </Link>
        </Card>
      </div>
      <StudioGallery workflow={setup.workflow} />
      <details className="workspace-disclosure mb-7">
        <summary>Workspace insights &amp; inventory</summary>
        <div className="disclosure-body space-y-5">
          <BusinessInsightSummary />
          <InventoryCard />
        </div>
      </details>
      <Card>
        <div className="flex items-center justify-between px-5 py-5">
          <div>
            <p className="eyebrow text-muted-foreground">
              Relationships in motion
            </p>
            <h2 className="mt-1.5 text-base font-medium">
              Recently updated · up to 5
            </h2>
          </div>
          <Link
            href="/dashboard/leads"
            className="flex items-center gap-2 text-xs text-muted-foreground hover:text-primary"
          >
            All leads
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
        <LeadsTable leads={recent.leads} canDelete={recent.canDelete} />
      </Card>
      <div className="mt-7 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>Built for fit. Designed for follow-through.</span>
        <span>
          {summary.won} {summary.won === 1 ? "opportunity" : "opportunities"}{" "}
          marked won · Contract and payment tracking arrives in a later phase.
        </span>
      </div>
    </>
  );
}
