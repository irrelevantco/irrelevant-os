"use client";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Arrows, useSwipe } from "../interaction/sequence";
import { Bumper } from "../interaction/bumper";
import { StepTransition } from "../ui/StepTransition";
import { WorkerStatus } from "../models/worker-status";
export type DailyTask = {
  id: string;
  title: string;
  detail: string;
  href: string;
  action: string;
};
function subscribe(refresh: () => void) {
  window.addEventListener("storage", refresh);
  return () => window.removeEventListener("storage", refresh);
}
function readIds(text: string | null): string[] {
  try {
    const value = JSON.parse(text ?? "[]");
    return Array.isArray(value)
      ? value.filter((id) => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}
export function TaskDeck({
  tasks,
  title,
  scope,
  sales,
  creator,
  offline,
  failed,
  empty,
}: {
  sales: boolean;
  tasks: DailyTask[];
  title: string;
  scope: string;
  creator: boolean;
  offline: boolean;
  failed: boolean;
  empty: string[];
}) {
  const [online, setOnline] = useState(false);
  const [i, setIndex] = useState(0);
  const key = "morning:" + scope;
  const [fallback, setFallback] = useState<string[] | null>(null);
  const saved = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const done = fallback ?? readIds(saved);
  const temporary = fallback !== null;
  const index = Math.min(i, Math.max(0, tasks.length - 1));
  const task = tasks[index];
  const move = (d: number) => {
    if (tasks[index + d]) setIndex(index + d);
  };
  const swipe = useSwipe(move);
  const cta =
    "inline-flex items-center justify-center rounded-full min-h-14 px-6 bg-primary text-primary-foreground font-semibold";
  return (
    <section className="mx-auto max-w-3xl space-y-5">
      <p className="eyebrow text-primary">Daily review</p>
      <h1 className="text-4xl font-semibold">Morning 25</h1>
      <p>{title}</p>
      {creator && <WorkerStatus onStatus={setOnline} />}
      {offline && (
        <details className="ir-status">
          <summary>Sending setup · Connect Gmail</summary>
          <h2 className="text-xl font-semibold">
            Gmail disconnected or needs verification
          </h2>
          <p>
            Connect your mailbox to review email tasks. Calls stay available.
          </p>
          <Link className={cta} href="/dashboard/connections#google-account">
            Connect Gmail
          </Link>
        </details>
      )}
      {failed ? (
        <p role="alert">Could not load work. Reload to try again.</p>
      ) : creator && !online ? (
        <Link className={cta} href="/dashboard/studio#studio-setup">
          Connect your PC
        </Link>
      ) : task ? (
        <div className="ir-morning" {...swipe}>
          <div className="ir-deck-tools">
            <Bumper
              options={tasks.map((_, n) => `Card ${n + 1} of ${tasks.length}`)}
              label="Daily task"
              index={index}
              onChange={setIndex}
            />
            <Arrows
              move={move}
              back={index > 0}
              next={index < tasks.length - 1}
            />
          </div>{" "}
          <StepTransition step={index} tab>
            <article className="surface-glass space-y-5 rounded-3xl p-6 sm:p-10">
              <p className="text-primary">{task.detail}</p>
              <h2 className="ir-card-name text-3xl font-semibold break-words">
                {task.title}
              </h2>
              <Link className={cta} href={task.href}>
                {task.action}
              </Link>
              <label className="flex min-h-12 items-center gap-3">
                <input
                  type="checkbox"
                  checked={done.includes(task.id)}
                  onChange={(e) => {
                    const next = e.target.checked
                      ? [...done, task.id]
                      : done.filter((id) => id !== task.id);

                    try {
                      localStorage.setItem(key, JSON.stringify(next));
                      setFallback(null);
                      window.dispatchEvent(new Event("storage"));
                    } catch {
                      setFallback(next);
                    }
                  }}
                />
                Reviewed today · {temporary ? "until reload" : "on this device"}
              </label>
            </article>
          </StepTransition>
        </div>
      ) : (
        <div className="space-y-4">
          <p>No other records to review.</p>
          <Link className={cta} href={empty[1]}>
            {empty[0]}
          </Link>
        </div>
      )}
      {sales && (
        <Link
          className="inline-flex min-h-12 items-center underline"
          href="/dashboard/leads?tab=drafts"
        >
          Open drafts and call outcomes
        </Link>
      )}
    </section>
  );
}
