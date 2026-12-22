"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowUpRight } from "lucide-react";
import type { Chapter } from "./recap";
import { Arrows, useSwipe } from "../interaction/sequence";

export function CommandCards({
  chapters,
  index,
  choose,
}: {
  chapters: Chapter[];
  index: number;
  choose: (i: number) => void;
}) {
  const current = chapters[index];
  const value = current.count?.toLocaleString("en-US");
  const move = (d: number) => choose(index + d);
  const swipe = useSwipe(move);
  const tabs = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tab = tabs.current?.children[index] as HTMLElement;
    if (tab && tabs.current)
      tabs.current.scrollLeft =
        tab.offsetLeft - (tabs.current.clientWidth - tab.offsetWidth) / 2;
  }, [index]);
  const number = (n: number) => String(n).padStart(2, "0");
  return (
    <section
      className="recap ir-command"
      data-custom={!chapters.some((c) => c.count != null)}
      aria-label="Command cards"
    >
      <div className="recap-panel" {...swipe}>
        <div className="recap-tools">
          <span>
            iR　{number(index + 1)} of {number(chapters.length)}
          </span>
          <Arrows move={move} />
        </div>
        <div key={index} aria-live="polite" className="ir-metric">
          <h2>{current.title || current.label}</h2>
          {value !== undefined ? (
            <strong className={value.length > 6 ? "long-number" : ""}>
              {value}
            </strong>
          ) : (
            <p>{current.detail}</p>
          )}
          <Link href={current.href}>
            {current.action}
            <ArrowUpRight size={19} />
          </Link>
        </div>
      </div>
      <div
        className="recap-tabs"
        ref={tabs}
        role="group"
        aria-label="Workspace highlights"
      >
        {chapters.map((c, i) => (
          <button
            type="button"
            key={c.key ?? c.label}
            aria-pressed={i === index}
            onClick={() => choose(i)}
          >
            {c.label}
          </button>
        ))}
      </div>
    </section>
  );
}
