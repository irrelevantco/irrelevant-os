"use client";

import { useRef, useId } from "react";
import { CommandCards } from "./command-cards";
import { Bumper } from "../interaction/bumper";
import Link from "next/link";

import { useRouter, useSearchParams } from "next/navigation";
import { WorkflowRail } from "../workflow-rail";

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
  featured = false,
  navigationLabel,
  mode = "overview",
  active,
  onSelect,
  disableNext,
  disabled = false,
}: {
  featured?: boolean;
  navigationLabel?: string;
  active?: number;
  onSelect?: (index: number) => void;
  disableNext?: boolean;
  disabled?: boolean;
  chapters: Chapter[];
  mode?: "overview" | "playbook" | "replies";
}) {
  const router = useRouter();

  const param = { overview: "chapter", playbook: "tab", replies: "view" }[mode];
  const label = {
    overview: "Workspace highlights",
    playbook: "Playbook views",
    replies: "Reply views",
  }[mode];
  const tabs = useRef<HTMLDivElement>(null);
  const id = useId();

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
  }
  if (mode === "overview" && !onSelect && featured)
    return (
      <>
        <CommandCards chapters={chapters} index={index} choose={choose} />
        <WorkflowRail />
      </>
    );

  return (
    <>
      <section
        className="workspace-brief"
        data-mode={mode}
        aria-label={label}
        onKeyDown={(e) => {
          if (!tabs.current?.contains(e.target as Node)) return;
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
        {mode === "overview" && onSelect ? (
          <Bumper
            disableNext={disableNext}
            label="Choose step"
            index={index}
            options={chapters.map((c) => c.label)}
            disabled={disabled}
            onChange={choose}
          />
        ) : mode === "overview" ? (
          <nav
            aria-label={navigationLabel ?? label}
            className="workspace-links"
          >
            {chapters.map((c) => (
              <Link
                key={c.label}
                href={c.href}
                title={c.detail}
                onClick={() => {
                  if (c.href.startsWith("#")) {
                    const el = document.getElementById(c.href.slice(1));
                    const d = el?.closest("details");
                    if (d) d.open = true;
                    if (el) {
                      if (
                        !el.hasAttribute("tabindex") &&
                        !el.matches("input,select,textarea,button,a")
                      )
                        el.tabIndex = -1;
                      el.focus({ preventScroll: true });
                    }
                  }
                }}
              >
                {c.action === "Open settings" ? c.label : c.action}
              </Link>
            ))}
          </nav>
        ) : (
          <>
            <div
              ref={tabs}
              role="tablist"
              aria-label={label}
              className="workspace-links"
            >
              {chapters.map((c, i) => (
                <button
                  type="button"
                  disabled={disabled}
                  key={c.label}
                  id={mode === "playbook" ? "pb-tab-" + c.key : id + i}
                  role="tab"
                  aria-label={c.label}
                  aria-controls={mode === "playbook" ? "pb-panel-" + c.key : id}
                  aria-selected={index === i}
                  tabIndex={index === i ? 0 : -1}
                  onClick={() => choose(i)}
                >
                  {c.label}
                  {mode === "playbook" &&
                    c.key === "calls" &&
                    c.count != null && <span className="ml-2">{c.count}</span>}
                </button>
              ))}
            </div>
            {mode !== "playbook" && (
              <div role="tabpanel" id={id} aria-labelledby={id + index}>
                <Link
                  href={current.href}
                  aria-disabled={disabled}
                  onClick={(event) => {
                    if (disabled) event.preventDefault();
                  }}
                >
                  {current.action}
                </Link>
              </div>
            )}
          </>
        )}
      </section>
      {!navigationLabel &&
        (query.has("flow") || !(mode === "overview" && onSelect)) && (
          <WorkflowRail />
        )}
    </>
  );
}
