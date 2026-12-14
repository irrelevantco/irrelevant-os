"use client";

import { useRef, useId, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { WorkflowRail } from "../workflow-rail";
import { ChapterLight } from "./tide";
import { StepTransition } from "@/components/ui/StepTransition";

export type Chapter = {
  label: string;
  title?: string;
  key?: string;
  count?: number | null;
  detail: string;
  href: string;
  action: string;
};
export function Recap({
  chapters,
  mode = "overview",
  active,
  onSelect,
  disabled = false,
}: {
  active?: number;
  onSelect?: (index: number) => void;
  disabled?: boolean;
  chapters: Chapter[];
  mode?: "overview" | "playbook" | "replies";
}) {
  const router = useRouter();
  const [direction, setDirection] = useState<1 | -1>(1);
  const param = { overview: "chapter", playbook: "tab", replies: "view" }[mode];
  const label = {
    overview: "Workspace highlights",
    playbook: "Playbook views",
    replies: "Reply views",
  }[mode];
  const tabs = useRef<HTMLDivElement>(null);
  const id = useId();
  const start = useRef<{ x: number; y: number } | null>(null);
  const query = useSearchParams();
  const index =
    active ??
    Math.max(
      0,
      chapters.findIndex((c) => (c.key ?? c.label) === query.get(param)),
    );
  const current = chapters[index];
  if (!current) return null;
  function choose(n: number, focus = false) {
    if (disabled) return;
    const next = (n + chapters.length) % chapters.length;
    const chapter = chapters[next];
    if (next !== index) {
      setDirection(n > index ? 1 : -1);
      if (onSelect) onSelect(next);
      else {
        const url = new URL(window.location.href);
        url.hash = "";
        // Mail filters are server-rendered. Drop thread, lead and pagination from the previous queue.
        if (mode === "replies") url.search = "";
        url.searchParams.set(param, chapter.key ?? chapter.label);
        if (mode === "replies")
          router.replace(url.pathname + url.search, { scroll: false });
        else window.history.replaceState(null, "", url);
      }
    }
    const tab = tabs.current?.querySelectorAll("button")[next];
    if (focus) tab?.focus({ preventScroll: true });
    const track = tabs.current;
    if (track && tab)
      track.scrollLeft +=
        tab.getBoundingClientRect().left -
        track.getBoundingClientRect().left +
        (tab.offsetWidth - track.clientWidth) / 2;
  }
  const value = current.count?.toLocaleString("en-US");
  return (
    <>
      <section
        className="recap"
        data-mode={mode}
        aria-label={label}
        onKeyDown={(e) => {
          const target = {
            ArrowRight: index + 1,
            ArrowLeft: index - 1,
            Home: 0,
            End: chapters.length - 1,
          }[e.key];
          if (target !== undefined) {
            e.preventDefault();
            choose(target, tabs.current?.contains(e.target as Node));
          }
        }}
      >
        <div
          className="recap-panel"
          role={mode === "playbook" ? "group" : "tabpanel"}
          id={id}
          aria-labelledby={
            mode === "playbook" ? "pb-tab-" + current.key : id + index
          }
          onTouchStart={(e) => {
            const p = e.touches[0];
            start.current =
              e.touches.length === 1 ? { x: p.clientX, y: p.clientY } : null;
          }}
          onTouchEnd={(e) => {
            const p = e.changedTouches[0],
              origin = start.current;
            start.current = null;
            if (!origin || chapters.length < 2) return;
            const dx = p.clientX - origin.x;
            if (
              Math.abs(dx) > 52 &&
              Math.abs(dx) > Math.abs(p.clientY - origin.y) * 1.6
            )
              choose(index + (dx < 0 ? 1 : -1));
          }}
        >
          <ChapterLight index={index} />
          <div className="recap-tools">
            <span>
              iR / {String(index + 1).padStart(2, "0")} of{" "}
              {String(chapters.length).padStart(2, "0")}
            </span>
            {chapters.length > 1 && (
              <div>
                <button
                  type="button"
                  disabled={disabled}
                  aria-label="Previous highlight"
                  onClick={() => choose(index - 1)}
                >
                  <ArrowLeft />
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  aria-label="Next highlight"
                  onClick={() => choose(index + 1)}
                >
                  <ArrowRight />
                </button>
              </div>
            )}
          </div>
          <div aria-live="polite" aria-atomic="true">
            <StepTransition step={index} slide={direction}>
              <h2>{current.title ?? current.label}</h2>
              {value && (
                <strong className={value.length > 5 ? "long-number" : ""}>
                  {value}
                </strong>
              )}
              <p>{current.detail}</p>
              <Link
                href={current.href}
                onClick={(e) => {
                  if (!current.href.startsWith("#")) return;
                  const target = document.getElementById(current.href.slice(1));
                  if (!target) return;
                  const disclosure = target.closest("details");
                  if (disclosure) disclosure.open = true;
                  if (
                    !target.matches("input,select,textarea,button,a,[tabindex]")
                  )
                    target.tabIndex = -1;
                  e.preventDefault();
                  (target.matches("details")
                    ? (target.querySelector("summary") ?? target)
                    : target
                  ).focus({ preventScroll: true });
                  target.scrollIntoView({ block: "start" });
                }}
              >
                {current.action}
                <ArrowUpRight size={20} />
              </Link>
            </StepTransition>
          </div>
        </div>
        <div
          ref={tabs}
          role="tablist"
          aria-label={mode === "overview" ? "Overview sections" : label}
          className="recap-tabs"
        >
          {chapters.map((c, i) => (
            <button
              type="button"
              disabled={disabled}
              key={c.label}
              id={mode === "playbook" ? "pb-tab-" + c.key : id + i}
              role="tab"
              aria-controls={mode === "playbook" ? "pb-panel-" + c.key : id}
              aria-selected={index === i}
              tabIndex={index === i ? 0 : -1}
              onClick={() => choose(i)}
            >
              {c.label}
            </button>
          ))}
        </div>
      </section>
      <WorkflowRail />
    </>
  );
}
