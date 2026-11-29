"use client";
import {
  cloneElement,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactElement,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/components/interaction/preferences";
export function Tooltip({
  label,
  children,
}: {
  label: string;
  children: ReactElement<{ "aria-describedby"?: string }>;
}) {
  const id = useId();
  const root = useRef<HTMLSpanElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0, below: false });
  const reduce = useReducedMotion();
  useEffect(() => () => clearTimeout(timer.current), []);
  function show() {
    clearTimeout(timer.current);
    const r = root.current?.getBoundingClientRect();
    if (!r) return;
    const below = r.top < 65;
    setPosition({
      left: Math.min(innerWidth - 125, Math.max(125, r.left + r.width / 2)),
      top: below ? r.bottom + 9 : r.top - 9,
      below,
    });
    setOpen(true);
  }
  function hide() {
    clearTimeout(timer.current);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);
  return (
    <span
      ref={root}
      className="inline-flex"
      onPointerEnter={(e) => {
        if (e.pointerType !== "touch") timer.current = setTimeout(show, 200);
      }}
      onPointerLeave={hide}
      onFocusCapture={show}
      onBlurCapture={hide}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.preventDefault();
          e.stopPropagation();
          hide();
        }
      }}
    >
      {cloneElement(children, {
        "aria-describedby":
          [children.props["aria-describedby"], open ? id : null]
            .filter(Boolean)
            .join(" ") || undefined,
      })}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.span
                id={id}
                role="tooltip"
                className="ir-tooltip-anchor"
                style={{
                  left: position.left,
                  top: position.top,
                  transform: `translate(-50%, ${position.below ? "0" : "-100%"})`,
                }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
                transition={{
                  duration: reduce ? 0.1 : 0.16,
                  ease: [0.16, 1, 0.3, 1],
                }}
              >
                <motion.span
                  className="ir-tooltip"
                  initial={{ y: reduce ? 0 : position.below ? -6 : 6 }}
                  animate={{ y: 0 }}
                  transition={{
                    duration: reduce ? 0 : 0.16,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                >
                  {label}
                </motion.span>
              </motion.span>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </span>
  );
}
