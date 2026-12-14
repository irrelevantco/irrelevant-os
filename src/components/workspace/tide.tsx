"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { motion, useSpring } from "motion/react";
import { useReducedMotion } from "@/components/interaction/preferences";

const spring = { stiffness: 68, damping: 18 };
function useDrift() {
  const reduce = useReducedMotion();
  const x = useSpring(0, spring),
    y = useSpring(0, spring);
  useEffect(() => {
    if (reduce) return;
    function drift(e: PointerEvent) {
      if (document.hidden) return;
      x.set((e.clientX / window.innerWidth - 0.5) * 40);
      y.set((e.clientY / window.innerHeight - 0.5) * 32);
    }
    function settle() {
      x.set(0);
      y.set(0);
    }
    window.addEventListener("pointermove", drift, { passive: true });
    window.addEventListener("pointerdown", drift, { passive: true });
    window.addEventListener("pointerup", settle);
    window.addEventListener("pointercancel", settle);
    document.addEventListener("pointerleave", settle);
    return () => {
      window.removeEventListener("pointermove", drift);
      window.removeEventListener("pointerdown", drift);
      window.removeEventListener("pointerup", settle);
      window.removeEventListener("pointercancel", settle);
      document.removeEventListener("pointerleave", settle);
    };
  }, [reduce, x, y]);
  return reduce ? {} : { x, y };
}
export function ChapterLight({ index }: { index: number }) {
  return (
    <motion.div aria-hidden="true" className="chapter-drift" style={useDrift()}>
      <div className="recap-light" key={index} />
    </motion.div>
  );
}
export function Tide() {
  const path = usePathname();
  return (
    <motion.div className="tide" aria-hidden="true" style={useDrift()}>
      <span key={path} />
    </motion.div>
  );
}
