"use client";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { motion } from "motion/react";
import { useReducedMotion } from "@/components/interaction/preferences";
export const stepEase = [0.22, 1, 0.36, 1] as const;
export function StepTransition({
  step,
  children,
  tab = false,
  slide,
}: {
  step: number;
  children: ReactNode;
  tab?: boolean;
  slide?: 1 | -1;
}) {
  const previous = useRef(step);
  const root = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  useLayoutEffect(() => {
    const el = root.current;
    const from = previous.current;
    previous.current = step;
    if (!el || step === from) return;
    const direction = (slide ?? step - from) > 0 ? "forward" : "backward";
    el.dataset.direction = direction;
    if (tab && el.getBoundingClientRect().top < 0)
      el.scrollIntoView({ block: "start", behavior: "instant" });
    const heading = el.querySelector("h2");
    if (!tab && !slide && heading) {
      heading.tabIndex = -1;
      heading.focus();
    }
    if (reduce) {
      const fade = el.animate([{ opacity: 0.65 }, { opacity: 1 }], {
        duration: 180,
      });
      return () => fade.cancel();
    }
    const animation = el.animate(
      [
        {
          opacity: 0,
          transform:
            direction === "forward"
              ? "translateX(18px) scale(.985)"
              : "translateX(-18px) scale(.985)",
        },
        { opacity: 1, transform: "none" },
      ],
      { duration: 220, easing: "cubic-bezier(.22,1,.36,1)" },
    );
    return () => animation.cancel();
  }, [step, reduce, tab, slide]);
  return (
    <div ref={root} className="step-transition">
      {children}
    </div>
  );
}
export function ActiveTab() {
  const reduce = useReducedMotion();
  return (
    <motion.span
      aria-hidden
      className="active-tab-line"
      layoutId="active-tab-pill"
      transition={{ duration: reduce ? 0 : 0.22, ease: stepEase }}
    />
  );
}
