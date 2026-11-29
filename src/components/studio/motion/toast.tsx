"use client";
import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue } from "motion/react";
import { useReducedMotion } from "@/components/interaction/preferences";
import { X } from "lucide-react";
export type ToastNotice = {
  id: string;
  text: string;
  tone: "success" | "error";
  announce?: boolean;
};
export function StudioToast({
  notice,
  onDismiss,
}: {
  notice: ToastNotice;
  onDismiss: (id: string) => void;
}) {
  const reduce = useReducedMotion();
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const remaining = useRef(4000);
  const progress = useMotionValue(1);
  const paused = hover || focus;
  useEffect(() => {
    if (paused) return;
    const start = performance.now();
    const duration = remaining.current;
    const timer = setTimeout(() => onDismiss(notice.id), duration);
    const control = reduce
      ? null
      : animate(progress, 0, { duration: duration / 1000, ease: "linear" });
    return () => {
      clearTimeout(timer);
      control?.stop();
      remaining.current = Math.max(0, duration - (performance.now() - start));
    };
  }, [paused, notice.id, onDismiss, progress, reduce]);
  return (
    <motion.div
      layout="position"
      className="studio-toast"
      role={
        notice.announce === false
          ? undefined
          : notice.tone === "error"
            ? "alert"
            : "status"
      }
      initial={{ opacity: 0, x: reduce ? 0 : 16, scale: reduce ? 1 : 0.95 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{
        opacity: 0,
        x: reduce ? 0 : 16,
        transition: { duration: reduce ? 0.08 : 0.15, ease: "easeOut" },
      }}
      transition={
        reduce
          ? { duration: 0.1 }
          : { type: "spring", stiffness: 500, damping: 35 }
      }
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocusCapture={() => setFocus(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setFocus(false);
      }}
    >
      <span
        className={`studio-status-dot ${notice.tone === "error" ? "error" : ""}`}
      />
      <p>{notice.text}</p>
      <button
        type="button"
        className="ir-icon-button"
        onClick={() => onDismiss(notice.id)}
        aria-label="Dismiss notification"
      >
        <X size={14} />
      </button>
      <motion.span
        aria-hidden="true"
        className="studio-toast-timer"
        style={{ scaleX: reduce ? 1 : progress, opacity: reduce ? 0.35 : 1 }}
      />
    </motion.div>
  );
}
