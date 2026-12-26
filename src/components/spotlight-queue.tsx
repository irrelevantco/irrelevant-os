import Link from "next/link";
import { Card } from "@/components/ui/card";
import type { SpotlightSnapshot } from "@/lib/spotlight-data";
import { WorkspaceNextAction } from "./workspace-next-action";
export function SpotlightQueue({ snapshot }: { snapshot: SpotlightSnapshot }) {
  return (
    <Card className="min-w-0 p-5" aria-label="Spotlight queue">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Spotlight queue</h2>
        <Link
          href="/dashboard/grow"
          className="min-h-11 content-center text-sm text-primary underline"
        >
          Open Grow →
        </Link>
      </div>
      <div className="mt-4">
        <WorkspaceNextAction snapshot={snapshot} />
      </div>
      <section
        aria-label="Qualified leads first"
        className="my-5 border-y border-border py-4"
      >
        <h3 className="text-sm font-semibold">
          Qualified stage · {snapshot.qualifiedCount} total · showing up to 5
        </h3>
        {snapshot.qualified.length ? (
          <ul className="mt-3 space-y-2">
            {snapshot.qualified.map((lead) => (
              <li key={lead.id}>
                <Link
                  href={`/dashboard/research/${lead.id}`}
                  className="inline-flex min-h-11 items-center text-sm text-primary underline"
                >
                  {lead.business.name}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-xs text-muted-foreground">
            No leads are currently marked Qualified.
          </p>
        )}
        {snapshot.qualifiedCount > snapshot.qualified.length && (
          <Link
            href="/dashboard/leads?status=Qualified"
            className="text-xs text-primary underline"
          >
            View all {snapshot.qualifiedCount} Qualified leads
          </Link>
        )}
      </section>
      <p className="mb-5 text-sm">
        Next follow-up due:{" "}
        {snapshot.next ? (
          <Link
            className="text-primary underline"
            href={`/dashboard/outreach/${snapshot.next.id}`}
          >
            {snapshot.next.next_follow_up} · {snapshot.next.business.name}
          </Link>
        ) : (
          "None recorded on open leads."
        )}
      </p>
      <details className="workspace-disclosure">
        <summary>
          Pipeline breakdown{" "}
          <span className="mr-auto text-xs font-normal text-muted-foreground">
            {snapshot.stages.length} CRM stages
          </span>
        </summary>
        <div className="disclosure-body">
          <p className="mb-4 text-xs leading-6 text-muted-foreground">
            Existing CRM stages. Video production and member previews have no
            separate tracker.
          </p>
          <dl
            className="grid grid-cols-2 gap-4 sm:grid-cols-3"
            aria-label="Existing CRM stage counts"
          >
            {snapshot.stages.map(({ status, count }) => (
              <div key={status}>
                <dt className="text-xs text-muted-foreground">
                  <Link
                    className="underline hover:text-primary"
                    href={`/dashboard/leads?status=${encodeURIComponent(status)}`}
                  >
                    {status}
                  </Link>
                </dt>
                <dd className="mt-1 text-lg tabular-nums">{count}</dd>
              </div>
            ))}
          </dl>
        </div>
      </details>
    </Card>
  );
}
