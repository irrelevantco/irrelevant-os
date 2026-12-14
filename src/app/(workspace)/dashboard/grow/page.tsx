import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { WorkspaceNextAction } from "@/components/workspace-next-action";
import { getSummary } from "@/lib/data";
import { spotlightSnapshot } from "@/lib/spotlight-data";
import { SPOTLIGHT_TEMPLATES } from "@/lib/outreach/spotlight-templates";
export default async function GrowPage() {
  const snapshot = await spotlightSnapshot(await getSummary());
  return (
    <>
      <PageHeading
        chapters={snapshot.tasks.map((t) => ({
          label: t.title,
          count: t.count,
          detail: t.unit,
          action: "Open " + t.title,
          href: t.href,
        }))}
        eyebrow="Growth / Spotlight"
        title="Start with a Spotlight."
        description="Research first. Make a thoughtful invitation, agree on the visit, deliver the work and listen before offering more."
      />
      <Link
        href="/dashboard/playbook"
        className="mb-6 flex min-h-12 items-center rounded-xl border border-primary/40 px-4 text-base text-primary"
      >
        Open daily Playbook → Morning drafts and follow-up calls
      </Link>
      <div className="mb-6">
        <WorkspaceNextAction snapshot={snapshot} />
      </div>
      <p className="mb-4 text-xs leading-6 text-muted-foreground">
        One workflow, five places to work. Counts use the labeled CRM statuses;
        Studio counts synced project labels.
      </p>
      <ol aria-label="Spotlight workflow" className="space-y-3">
        {snapshot.tasks.map((task, i) => (
          <li key={task.href}>
            <Link href={task.href} className="workflow-step-link">
              <span className="workflow-step-number">0{i + 1}</span>
              <div className="min-w-0">
                <h2 className="text-base font-semibold">{task.title} →</h2>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  {task.description}
                </p>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {task.unit}
                </p>
              </div>
              <span className="workflow-step-count tabular-nums">
                {task.count ?? "—"}
                <span className="sr-only">
                  {task.count === null ? "Owner only" : ""}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <section
        aria-label="Spotlight reference material"
        className="mt-7 space-y-4"
      >
        <h2 className="text-lg font-semibold">Pitch and offer reference</h2>
        <p className="text-xs leading-6 text-muted-foreground">
          Supplied copy only. A template is not evidence, permission to send, a
          signed agreement or OS access. Preview and member tracking remain
          manual; no membership or billing system is activated.
        </p>
        {SPOTLIGHT_TEMPLATES.filter((t) =>
          ["pitch-3-minute", "local-presence-offer"].includes(t.id),
        ).map((t) => (
          <details
            key={t.id}
            className="rounded-lg border border-border bg-card p-5"
          >
            <summary className="min-h-11 cursor-pointer content-center font-medium">
              {t.name}
            </summary>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-7">
              {t.body}
            </p>
          </details>
        ))}
      </section>
    </>
  );
}
