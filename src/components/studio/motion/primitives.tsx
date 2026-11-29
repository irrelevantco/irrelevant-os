"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { motion, useAnimate, useReducedMotion } from "motion/react";
import { useStudioBoot } from "./provider";
export function PageTransition({ children }: { children: ReactNode }) {
  const path = usePathname();
  const previousPath = useRef(path);
  const [scope, animate] = useAnimate();
  const reduce = useReducedMotion();
  useEffect(() => {
    // The cold-load shell owns its entrance. Only animate later navigations,
    // so hydration cannot move a small link underneath the first pointer tap.
    if (previousPath.current === path) return;
    previousPath.current = path;
    const element = scope.current;
    if (reduce) void animate(scope.current, { x: 0, y: 0 }, { duration: 0 });
    const control = animate(
      scope.current,
      { opacity: [0, 1], ...(reduce ? {} : { y: [12, 0] }) },
      { duration: reduce ? 0.15 : 0.28, ease: [0.16, 1, 0.3, 1] },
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
    };
  }, [path, reduce, animate, scope]);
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
  part,
  className,
}: {
  children: ReactNode;
  part: "rail" | "header" | "content";
  className?: string;
}) {
  const { ready, animateShell } = useStudioBoot();
  const [scope, animate] = useAnimate();
  const played = useRef(false);
  const reduce = useReducedMotion();
  useEffect(() => {
    const element = scope.current;
    if (reduce || !animateShell) {
      element.style.removeProperty("transform");
      element.style.setProperty("opacity", "1");
      return;
    }
    if (!ready || played.current) return;
    played.current = true;
    const control = animate(
      scope.current,
      {
        opacity: [0, 1],
        ...(reduce
          ? {}
          : part === "rail"
            ? { x: [-12, 0] }
            : part === "header"
              ? { y: [-8, 0] }
              : { y: [12, 0] }),
      },
      {
        duration: reduce
          ? 0.15
          : part === "rail"
            ? 0.26
            : part === "header"
              ? 0.22
              : 0.28,
        delay: reduce
          ? 0
          : part === "header"
            ? 0.06
            : part === "content"
              ? 0.12
              : 0,
        ease: [0.16, 1, 0.3, 1],
      },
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
    };
  }, [ready, animateShell, animate, scope, part, reduce]);
  return (
    <div ref={scope} className={className}>
      {children}
    </div>
  );
}
