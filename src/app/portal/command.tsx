"use client";
import { useLayoutEffect, useState, useRef } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { Arrows, useSwipe } from "@/components/interaction/sequence";
import { cardIndex, cardName, stepCard, commandURL } from "@/lib/neon/command";
import { useTrail } from "./trail";
import { Button } from "@/components/ui/button";
import type { readWorkspace } from "@/lib/neon/workspace";
import { STATUSES } from "@/lib/domain";
type Data = NonNullable<Awaited<ReturnType<typeof readWorkspace>>>;
export function Command({
  org,
  initial,
  counts,
  recent,
  save,
  owner,
}: {
  org: string;
  initial?: string;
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
  const [index, setIndex] = useState<number | null>(() => cardIndex(initial));
  const [direction, setDirection] = useState(1);
  const root = useRef<HTMLElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const trail = useTrail();
  const reduced = useReducedMotion();
  const selected = index ?? 0;
  const current = chapters[selected];
  const destination = current.href + "&card=" + cardName(index);
  const move = (delta: number) => choose(stepCard(selected, delta), delta);
  const swipe = useSwipe(move);
  function choose(n: number | null, dir = 1) {
    const el = root.current;
    const pane = el?.closest<HTMLElement>("[data-card-scroll]");
    if (trail.current && pane) {
      trail.current.scroll[index ?? -1] = pane.scrollTop;
      trail.current.last = n;
    }
    setDirection(dir);
    setIndex(n);
    window.history.replaceState(null, "", commandURL(n));
  }
  useLayoutEffect(() => {
    const el = root.current!;
    if (!trail.current || trail.current.org !== org)
      trail.current = {
        org,
        last: 0,
        scroll: [],
        open: new Set(),
        dates: new Map(),
      };
    const state = trail.current;
    const restore = () => {
      const param = new URL(location.href).searchParams.get("card");
      const n = param === null ? state.last : cardIndex(param);
      setIndex(n);
      state.last = n;
    };
    restore();
    for (const node of el.querySelectorAll<HTMLDetailsElement>(
      "details[data-key]",
    )) {
      node.open = state.open.has(node.dataset.key!);
    }
    for (const input of el.querySelectorAll<HTMLInputElement>(
      "input[data-date]",
    )) {
      const date = state.dates.get(input.dataset.date!);
      if (date !== undefined) input.value = date;
    }
    window.addEventListener("popstate", restore);
    return () => {
      window.removeEventListener("popstate", restore);
      state.dates.clear();
      state.open.clear();
      for (const node of el.querySelectorAll<HTMLDetailsElement>(
        "details[data-key]",
      )) {
        if (node.open) state.open.add(node.dataset.key!);
        else state.open.delete(node.dataset.key!);
      }
      for (const input of el.querySelectorAll<HTMLInputElement>(
        "input[data-date]",
      ))
        state.dates.set(input.dataset.date!, input.value);
    };
  }, [org, trail]);
  useLayoutEffect(() => {
    const pane = root.current!.closest<HTMLElement>("[data-card-scroll]")!;
    const state = trail.current!;
    const key = index ?? -1;
    pane.scrollTop = state.scroll[key] ?? 0;
    const remember = () => {
      state.scroll[key] = pane.scrollTop;
    };
    pane.addEventListener("scroll", remember);
    pane.addEventListener("click", remember, true);
    const row = tabs.current!;
    const active = row.children[selected] as HTMLElement;
    row.scrollTo({
      left: active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2,
      behavior: reduced ? "instant" : "smooth",
    });
    return () => {
      pane.removeEventListener("scroll", remember);
      pane.removeEventListener("click", remember, true);
    };
  }, [index, selected, trail, reduced]);
  const copy = [
    [
      "Business directory",
      "Review recent changes, add a follow-up date or explore all businesses.",
    ],
    [
      "Outreach drafts",
      "Read saved emails and call scripts before reaching out.",
    ],
    [
      "Due today or earlier",
      "Review the conversations that need your attention in Playbook.",
    ],
    ["Studio projects", "Find saved projects and see who each one is for."],
    [
      "Qualified & progressing",
      "See where businesses stand across your pipeline.",
    ],
    [
      "Daily review",
      "Check follow-ups, read drafts and look ahead to upcoming meetings.",
    ],
  ];
  const amount = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(summary.open_value_cents / 100);
  return (
    <section ref={root} className="portal-command" aria-label="Command cards">
      <div id="command-panel" hidden={index === null}>
        <div className="command-poster" {...swipe}>
          <div className="command-tools">
            <Link href={destination} aria-label={"Open " + current.label}>
              iR　{String(selected + 1).padStart(2, "0")} of 06
            </Link>
            <Arrows move={move} />
          </div>
          <div
            className="command-slide"
            key={selected}
            data-forward={direction > 0}
            aria-live="polite"
          >
            <Link href={destination} className="command-number">
              <h2>{current.label}</h2>
              <strong>{current.count?.toLocaleString("en-US") ?? "03"}</strong>
              {current.count === undefined && <span>review steps</span>}
            </Link>
            <div className="command-description">
              <h3>{copy[selected][0]}</h3>
              <p>{copy[selected][1]}</p>
              <Link href={destination}>
                {current.action}
                <ArrowUpRight size={19} />
              </Link>
            </div>
          </div>
        </div>
      </div>
      <div
        className="command-tabs"
        role="group"
        aria-label="Command views"
        ref={tabs}
      >
        {chapters.map((chapter, i) => (
          <button
            key={chapter.label}
            type="button"
            aria-expanded={index === i}
            aria-pressed={index === i}
            aria-controls="command-panel command-details"
            onKeyDown={(e) => {
              const n =
                e.key === "ArrowLeft"
                  ? stepCard(i, -1)
                  : e.key === "ArrowRight"
                    ? stepCard(i, 1)
                    : e.key === "Home"
                      ? 0
                      : e.key === "End"
                        ? chapters.length - 1
                        : null;
              if (n === null) return;
              e.preventDefault();
              choose(n, e.key === "ArrowLeft" ? -1 : 1);
              (tabs.current!.children[n] as HTMLElement).focus({
                preventScroll: true,
              });
            }}
            onClick={() =>
              choose(index === i ? null : i, i < selected ? -1 : 1)
            }
          >
            {index === i && (
              <motion.span
                className="tab-fill"
                layoutId="portal-tab"
                transition={{ duration: reduced ? 0 : 0.24 }}
              />
            )}
            <span>{chapter.label}</span>
          </button>
        ))}
      </div>
      <div
        className="portal-under"
        hidden={index === null}
        id="command-details"
      >
        {chapters.map((chapter, i) => (
          <div key={chapter.label} hidden={i !== index}>
            <details data-key={chapter.label} className="portal-detail">
              <summary>{i === 5 ? "Daily review" : chapter.detail}</summary>
              {i === 0 && (
                <>
                  {!recent.length && (
                    <p>No businesses yet. Choose New business to add one.</p>
                  )}
                  {recent.map((l) => (
                    <details data-key={l.id} key={l.id} className="border-t">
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
                              data-date={l.id + l.revision}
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
                    href="/portal?view=grow&card=growth"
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
                href={destination}
              >
                {chapter.action}
              </Link>
            </details>
          </div>
        ))}
        <details data-key="overview" className="portal-detail">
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
      </div>
    </section>
  );
}
