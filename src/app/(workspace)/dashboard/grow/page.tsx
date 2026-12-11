import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { Card } from "@/components/ui/card";
import { getSummary } from "@/lib/data";
import { spotlightSnapshot } from "@/lib/spotlight-data";
import { SPOTLIGHT_TEMPLATES } from "@/lib/outreach/spotlight-templates";
export default async function GrowPage() {
  const snapshot = await spotlightSnapshot(await getSummary());
  return (
    <>
      <PageHeading
        eyebrow="Growth / Spotlight"
        title="Start with a Spotlight."
        description="Research first. Make a thoughtful invitation, agree on the visit, deliver the work and listen before offering more."
      />
      <p className="mb-6 max-w-3xl text-sm leading-6 text-muted-foreground">
        These are links to existing workflows, not new pipeline stages. Counts
        describe the CRM statuses or project labels shown below; they do not
        assert that filming, delivery or a sale occurred.
      </p>
      <ol aria-label="Spotlight workflow" className="grid gap-4 md:grid-cols-2">
        {snapshot.tasks.map((task, i) => (
          <li key={task.href}>
            <Link
              href={task.href}
              className="block h-full rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
            >
              <Card className="h-full p-6 transition-colors hover:border-primary/50">
                <p className="eyebrow text-primary">0{i + 1}</p>
                <h2 className="mt-3 text-xl font-semibold">{task.title} →</h2>
                <p className="mt-3 text-2xl tabular-nums">
                  {task.count ?? "Owner only"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {task.unit}
                </p>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  {task.description}
                </p>
              </Card>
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
