"use client";
import {
  Children,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type TouchEvent,
} from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Bumper } from "./bumper";

export function useSwipe(move: (delta: number) => void) {
  const start = useRef<[number, number] | null>(null);
  return {
    onTouchStart(e: TouchEvent) {
      const t = e.touches[0];
      start.current =
        e.touches.length === 1 &&
        !(e.target as HTMLElement).closest(
          "input,textarea,select,button,a,label,[data-no-swipe]",
        )
          ? [t.clientX, t.clientY]
          : null;
    },
    onTouchEnd(e: TouchEvent) {
      const from = start.current;
      start.current = null;
      if (!from || e.defaultPrevented) return;
      const t = e.changedTouches[0],
        dx = t.clientX - from[0];
      if (
        Math.abs(dx) > 60 &&
        Math.abs(dx) > 2 * Math.abs(t.clientY - from[1])
      ) {
        e.stopPropagation();
        move(dx < 0 ? 1 : -1);
      }
    },
  };
}
export function Arrows({
  move,
  back = true,
  next = true,
}: {
  move: (delta: number) => void;
  back?: boolean;
  next?: boolean;
}) {
  return (
    <div className="ir-arrows">
      <button
        type="button"
        aria-label="Previous card"
        disabled={!back}
        onClick={() => move(-1)}
      >
        <ChevronLeft />
      </button>
      <button
        type="button"
        aria-label="Next card"
        disabled={!next}
        onClick={() => move(1)}
      >
        <ChevronRight />
      </button>
    </div>
  );
}
export function Progress({ index, total }: { index: number; total: number }) {
  return (
    <div className="ir-dots" aria-hidden>
      {Array.from({ length: total }, (_, n) => (
        <i key={n} data-current={index === n} />
      ))}
    </div>
  );
}

// Panels stay mounted so edits and native form controls survive a return trip.
export function Sequence({
  children,
  labels,
  questions = false,
  disabled = false,
  label = "Choose card",
  onStep,
  active,
  unit = "Card",
}: {
  children: ReactNode;
  labels?: string[];
  questions?: boolean;
  disabled?: boolean;
  label?: string;
  unit?: string;
  active?: number;
  onStep?: (i: number) => void;
}) {
  const panels = Children.toArray(children).filter(
    (child) => typeof child !== "string" || child.trim(),
  );
  const [local, setLocal] = useState(0);
  const index = Math.max(0, Math.min(active ?? local, panels.length - 1));
  function set(n: number) {
    setLocal(n);
    onStep?.(n);
  }
  const root = useRef<HTMLDivElement>(null);
  const positions = useRef<number[]>([]);
  const returning = useRef<number | null>(null);
  const total = panels.length;
  function go(i: number) {
    if (disabled || i < 0 || i >= total || i === index) return;
    const el = root.current!;
    if (questions && i > index) {
      const inputs = el.querySelectorAll<HTMLInputElement>(
        ":scope > .ir-slide:not([hidden]) :is(input,textarea,select)",
      );
      for (const input of inputs) if (!input.reportValidity()) return;
    }
    const pane = el.closest<HTMLElement>("[data-card-scroll]");
    positions.current[index] = pane?.scrollTop ?? window.scrollY;
    returning.current = positions.current[i] ?? null;
    set(i);
  }
  const swipe = useSwipe((d) => go(index + d));
  useLayoutEffect(() => {
    const el = root.current!;
    const pane = el.closest<HTMLElement>("[data-card-scroll]");
    if (returning.current !== null)
      (pane ?? window).scrollTo({
        top: returning.current,
        behavior: "instant",
      });
    else if (
      positions.current.length &&
      el.getBoundingClientRect().top < (pane?.getBoundingClientRect().top ?? 0)
    )
      el.scrollIntoView({ block: "start", behavior: "instant" });
  }, [index]);
  useEffect(() => {
    const el = root.current!;
    function reveal() {
      if (!location.hash) return;
      const target = document.getElementById(location.hash.slice(1));
      if (!target || !el.contains(target)) return;
      const i = Array.from(el.querySelectorAll(":scope > .ir-slide")).findIndex(
        (p) => p.contains(target),
      );
      if (i < 0) return;
      setLocal(i);
      requestAnimationFrame(() => target.scrollIntoView({ block: "nearest" }));
    }
    if (!questions) {
      reveal();
      window.addEventListener("hashchange", reveal);
    }
    return () => window.removeEventListener("hashchange", reveal);
  }, [questions]);
  return (
    <div
      ref={root}
      className="ir-sequence"
      aria-label={label}
      role="group"
      data-questions={questions}
      {...swipe}
      onKeyDown={(e) => {
        if (
          questions &&
          e.key === "Enter" &&
          e.target instanceof HTMLInputElement &&
          !e.nativeEvent.isComposing &&
          e.keyCode !== 229 &&
          !e.defaultPrevented &&
          index < total - 1
        ) {
          e.preventDefault();
          go(index + 1);
        }
      }}
      onInvalidCapture={(e) => {
        const hidden = (e.target as HTMLElement).closest<HTMLElement>(
          ".ir-slide[hidden]",
        );
        if (hidden && hidden.parentElement === root.current) {
          e.preventDefault();
          set(Number(hidden.dataset.step));
          requestAnimationFrame(() =>
            (e.target as HTMLInputElement).reportValidity(),
          );
        }
      }}
    >
      <div className="ir-sequence-head" aria-live="polite">
        <Bumper
          index={index}
          disabled={disabled}
          label={label}
          options={panels.map(
            (_, i) =>
              (questions ? "Question " : unit + " ") + (i + 1) + " of " + total,
          )}
          onChange={go}
          linear={questions}
        />
        <Progress index={index} total={total} />
      </div>
      {panels.map((panel, i) => (
        <div
          key={i}
          data-step={i}
          hidden={index !== i}
          className="ir-slide space-y-4"
        >
          {labels && <h3 className="ir-slide-title">{labels[i]}</h3>}
          {panel}
        </div>
      ))}
    </div>
  );
}
