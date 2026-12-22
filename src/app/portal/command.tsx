"use client";
import { useLayoutEffect, useState, useRef } from "react";
import Link from "next/link";
import { CommandCards } from "@/components/workspace/command-cards";
import { Button } from "@/components/ui/button";
import type { readWorkspace } from "@/lib/neon/workspace";
import { STATUSES } from "@/lib/domain";
type Data = NonNullable<Awaited<ReturnType<typeof readWorkspace>>>;
export function Command({
  counts,
  recent,
  save,
  owner,
}: {
  counts: Data["counts"];
  recent: Data["recent"];
  save: (f: FormData) => Promise<void>;
  owner: boolean;
}) {
  const summary = counts.summary;
  const stages = summary.by_status ?? {};
  const chapters = [
    {
      label: "Leads",
      count: counts.total,
      detail: "Recently updated businesses",
      href: "/portal?view=leads",
      action: "Explore leads",
    },
    {
      label: "Drafts",
      count: counts.drafts,
      detail: "Email drafts and call scripts",
      href: "/portal?view=outreach",
      action: "Read drafts",
    },
    {
      label: "Follow-ups",
      count: counts.due,
      detail: "Due today or earlier",
      href: "/portal?view=playbook",
      action: "Open Playbook",
    },
    {
      label: "Content",
      count: counts.projects,
      detail: "Studio projects",
      href: "/portal?view=studio",
      action: "View Studio",
    },
    {
      label: "Growth",
      count: summary.qualified,
      detail: "Pipeline by stage",
      href: "/portal?view=pipeline",
      action: "View pipeline",
    },
    {
      label: "Workflows",
      detail: "Review follow-ups, drafts and meetings.",
      href: "/portal?view=workflows",
      action: "Start a review",
    },
  ];
  const [index, setIndex] = useState(0);
  const root = useRef<HTMLElement>(null);
  const pane = () => root.current?.closest<HTMLElement>("[data-card-scroll]");
  const positions = useRef<number[]>([]);
  const target = useRef<number | null>(null);
  function choose(n: number) {
    n = (n + chapters.length) % chapters.length;
    if (n === index) return;
    positions.current[index] = pane()?.scrollTop ?? window.scrollY;
    target.current = positions.current[n] ?? 0;
    setIndex(n);
  }
  useLayoutEffect(() => {
    if (target.current !== null)
      (pane() ?? window).scrollTo({ top: target.current, behavior: "instant" });
  }, [index]);
  const amount = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(summary.open_value_cents / 100);
  return (
    <section ref={root} className="portal-command">
      <CommandCards chapters={chapters} index={index} choose={choose} />
      <div className="portal-under">
        {chapters.map((chapter, i) => (
          <div key={chapter.label} hidden={i !== index}>
            <details className="portal-detail">
              <summary>{i === 5 ? "Daily review" : chapter.detail}</summary>
              {i === 0 && (
                <>
                  {!recent.length && (
                    <p>No businesses yet. Choose New business to add one.</p>
                  )}
                  {recent.map((l) => (
                    <details key={l.id} className="border-t">
                      <summary>
                        {l.name} · {l.status}
                      </summary>
                      {owner ? (
                        <form
                          key={l.revision}
                          action={save}
                          className="flex items-end flex-wrap gap-3 py-3"
                        >
                          <input type="hidden" name="op" value="follow" />
                          <input type="hidden" name="id" value={l.id} />
                          <input
                            type="hidden"
                            name="revision"
                            value={l.revision}
                          />
                          <label>
                            Follow-up date
                            <input
                              className="block border rounded-xl p-3 mt-2"
                              type="date"
                              name="next_follow_up"
                              defaultValue={l.due ?? ""}
                            />
                          </label>
                          <Button>Save date</Button>
                        </form>
                      ) : (
                        <p>{l.due ?? "No follow-up scheduled"}</p>
                      )}
                    </details>
                  ))}
                </>
              )}
              {i === 1 && (
                <p>
                  {counts.drafts} businesses with saved drafts or call scripts.
                  Sending is unavailable.
                </p>
              )}
              {i === 2 && (
                <p>
                  {counts.due} due · {counts.calls} upcoming calls
                </p>
              )}
              {i === 3 && (
                <p>
                  {counts.projects} projects. The Spotlight queue and asset
                  uploads aren’t available here yet.
                </p>
              )}
              {i === 4 && (
                <>
                  <Link
                    className="inline-flex items-center underline"
                    href="/portal?view=grow"
                  >
                    Read growth reviews
                  </Link>
                  <div className="grid sm:grid-cols-2 gap-x-5">
                    {STATUSES.map((stage) => (
                      <p key={stage} className="flex justify-between py-2">
                        <span>{stage}</span>
                        <strong>{stages[stage] ?? 0}</strong>
                      </p>
                    ))}
                  </div>
                </>
              )}
              {i === 5 && (
                <p>
                  Check Playbook, read drafts and review your calendar.
                  Automated steps are unavailable.
                </p>
              )}
              <Link
                className="inline-flex items-center underline"
                href={chapter.href}
              >
                {chapter.action}
              </Link>
            </details>
          </div>
        ))}
        <details className="portal-detail">
          <summary>Business overview</summary>
          <dl className="grid sm:grid-cols-2 gap-2">
            {[
              ["Businesses in pipeline", counts.total],
              ["Qualified & progressing", summary.qualified],
              [
                "Open opportunity value",
                counts.estimated ? amount : "No estimates",
              ],
              ["Follow-ups due", counts.due],
            ].map(([label, value]) => (
              <div key={label} className="border rounded-2xl p-4">
                <dt>{label}</dt>
                <dd className="text-2xl font-semibold wrap-anywhere">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <p className="py-3">
            Open value uses estimates on {counts.estimated} open businesses.
            Won, lost and suppressed leads are excluded.
          </p>
        </details>
        <div className="flex justify-between items-center gap-2 pt-3">
          <Button
            variant="outline"
            disabled={!index}
            onClick={() => choose(index - 1)}
          >
            Back
          </Button>
          <span>Card {index + 1} of 6</span>
          <Button onClick={() => choose((index + 1) % chapters.length)}>
            {index === 5 ? "Restart" : "Next"}
          </Button>
        </div>
      </div>
    </section>
  );
}
