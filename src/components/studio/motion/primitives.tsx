"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { motion, useAnimate } from "motion/react";
import { useReducedMotion } from "@/components/interaction/preferences";
export function PageTransition({ children }: { children: ReactNode }) {
  const path = usePathname();
  const step = Number(useSearchParams().get("taskStep") ?? -1);
  const priorStep = useRef(step);
  const previousPath = useRef(path);
  const entryIndex = () =>
    (window as Window & { navigation?: { currentEntry?: { index: number } } })
      .navigation?.currentEntry?.index;
  const previousIndex = useRef<number | undefined>(undefined);
  const backward = useRef(false);
  useEffect(() => {
    previousIndex.current = entryIndex();
    const pop = () => {
      backward.current = true;
    };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  const [scope, animate] = useAnimate();
  const reduce = useReducedMotion();
  useEffect(() => {
    // The cold-load shell owns its entrance. Only animate later navigations,
    // so hydration cannot move a small link underneath the first pointer tap.
    if (previousPath.current === path && priorStep.current === step) return;
    const reverseStep = priorStep.current >= 0 && step < priorStep.current;
    priorStep.current = step;
    previousPath.current = path;
    const element = scope.current;
    const index = entryIndex();
    const reverse =
      index !== undefined && previousIndex.current !== undefined
        ? index < previousIndex.current
        : backward.current;
    previousIndex.current = index;
    backward.current = false;
    const control = animate(
      scope.current,
      {
        opacity: [0, 1],
        scale: reduce ? [1, 1] : [0.985, 1],
        x: reduce ? [0, 0] : [reverseStep || reverse ? -18 : 18, 0],
      },
      { duration: reduce ? 0.18 : 0.22, ease: [0.22, 1, 0.36, 1] },
    );
    let active = true;
    const settle = () => {
      if (active) {
        control.cancel();
        element.style.removeProperty("transform");
        element.style.setProperty("opacity", "1");
      }
    };
    void control.then(settle).catch(() => {});
    return () => {
      active = false;
      control.cancel();
      element?.style.removeProperty("transform");
      element?.style.setProperty("opacity", "1");
    };
  }, [path, step, reduce, animate, scope]);
  return (
    <div ref={scope} className="studio-page">
      {children}
    </div>
  );
}
export function StaggerContainer({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={false}
      whileInView="visible"
      viewport={{ once: true }}
      variants={{
        visible: {
          transition: {
            staggerChildren: reduce ? 0 : 0.04,
            delayChildren: reduce ? 0 : 0.12,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
export function StaggerItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={false}
      variants={{
        visible: {
          opacity: [0, 1],
          ...(reduce ? {} : { y: [12, 0] }),
          transition: { duration: reduce ? 0.15 : 0.28 },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
export function ShellEntrance({
  children,
  className,
}: {
  children: ReactNode;
  part: "rail" | "header" | "content";
  className?: string;
}) {
  return <div className={className}>{children}</div>;
}
