"use client";
import { useEffect } from "react";
import { motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
export type ToastNotice = {
  id: string;
  text: string;
  tone: "success" | "error";
};
export function StudioToast({
  notice,
  onDismiss,
}: {
  notice: ToastNotice;
  onDismiss: (id: string) => void;
}) {
  const reduce = useReducedMotion();
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(notice.id), 4000);
    return () => clearTimeout(timer);
  }, [notice.id, onDismiss]);
  return (
    <motion.div
      className="studio-toast"
      role={notice.tone === "error" ? "alert" : "status"}
      initial={{ opacity: 0, x: reduce ? 0 : 16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0.15 : 0.22 }}
    >
      <span
        className={
          notice.tone === "error"
            ? "studio-status-dot error"
            : "studio-status-dot"
        }
      />
      <p>{notice.text}</p>
      <button
        type="button"
        onClick={() => onDismiss(notice.id)}
        aria-label="Dismiss notification"
      >
        <X size={14} />
      </button>
      <motion.span
        className="studio-toast-timer"
        initial={{ scaleX: 1 }}
        animate={{ scaleX: 0 }}
        transition={{ duration: 4, ease: "linear" }}
      />
    </motion.div>
  );
}
