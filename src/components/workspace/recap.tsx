"use client";

import { useRef, useId, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { ChapterLight } from "./tide";
import { StepTransition } from "@/components/ui/StepTransition";

type Chapter = {
  label: string;
  count?: number | null;
  detail: string;
  href: string;
  action: string;
};
const colors = [
  "#dcff67",
  "#ff9987",
  "#b4aeff",
  "#82f1da",
  "#ffc774",
  "#d7baff",
];

export function Recap({ chapters }: { chapters: Chapter[] }) {
  const tabs = useRef<HTMLDivElement>(null);
  const id = useId();
  const start = useRef<{ x: number; y: number } | null>(null);
  const query = useSearchParams();
  const index = Math.max(
    0,
    chapters.findIndex((c) => c.label === query.get("chapter")),
  );
  const current = chapters[index];
  if (!current) return null;
  function choose(n: number, focus = false) {
    const next = (n + chapters.length) % chapters.length;
    const url = new URL(window.location.href);
    url.searchParams.set("chapter", chapters[next].label);
    window.history.replaceState(null, "", url);
    const tab = tabs.current?.querySelectorAll("button")[next];
    if (focus) tab?.focus({ preventScroll: true });
    tab?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  const value = current.count?.toLocaleString("en-US");
  return (
    <section
      className="recap"
      aria-label="Workspace highlights"
      style={{ "--tone": colors[index % colors.length] } as CSSProperties}
    >
      <div
        className="recap-panel"
        role="tabpanel"
        id={id}
        aria-labelledby={id + index}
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
                aria-label="Previous highlight"
                onClick={() => choose(index - 1)}
              >
                <ArrowLeft />
              </button>
              <button
                aria-label="Next highlight"
                onClick={() => choose(index + 1)}
              >
                <ArrowRight />
              </button>
            </div>
          )}
        </div>
        <div aria-live="polite" aria-atomic="true">
          <StepTransition step={index} tab>
            <h2>{current.label}</h2>
            {value && (
              <strong className={value.length > 5 ? "long-number" : ""}>
                {value}
              </strong>
            )}
            <p>{current.detail}</p>
            <Link href={current.href}>
              {current.action}
              <ArrowUpRight size={20} />
            </Link>
          </StepTransition>
        </div>
      </div>
      <div
        ref={tabs}
        role="tablist"
        aria-label="Overview sections"
        className="recap-tabs"
        onKeyDown={(e) => {
          const target = {
            ArrowRight: index + 1,
            ArrowLeft: index - 1,
            Home: 0,
            End: chapters.length - 1,
          }[e.key];
          if (target !== undefined) {
            e.preventDefault();
            choose(target, true);
          }
        }}
      >
        {chapters.map((c, i) => (
          <button
            key={c.label}
            id={id + i}
            role="tab"
            aria-controls={id}
            aria-selected={index === i}
            tabIndex={index === i ? 0 : -1}
            onClick={() => choose(i)}
          >
            {c.label}
          </button>
        ))}
      </div>
    </section>
  );
}
