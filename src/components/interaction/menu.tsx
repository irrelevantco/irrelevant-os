"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useIsPresent } from "motion/react";
import { useReducedMotion } from "@/components/interaction/preferences";
function Panel({
  children,
  id,
  onKeyDown,
}: {
  children: ReactNode;
  id: string;
  onKeyDown: React.KeyboardEventHandler<HTMLDivElement>;
}) {
  const present = useIsPresent();
  const reduce = useReducedMotion();
  return (
    <motion.div
      id={id}
      role="menu"
      inert={!present}
      className="ir-menu-panel"
      initial={{ opacity: 0, y: reduce ? 0 : -8, scale: reduce ? 1 : 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={{
        duration: present ? 0.22 : 0,
        ease: "easeOut",
      }}
      onKeyDown={onKeyDown}
    >
      {children}
    </motion.div>
  );
}
export function FadeMenu({
  label,
  icon,
  items,
}: {
  label: string;
  icon: ReactNode;
  items: { label: string; onSelect: () => void; disabled?: boolean }[];
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const close = (focus = false) => {
    setOpen(false);
    if (focus) trigger.current?.focus();
  };
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() =>
      root.current
        ?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')
        ?.focus(),
    );
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", outside);
    };
  }, [open]);
  return (
    <div
      ref={root}
      className="relative inline-flex"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        className="ir-icon-button"
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        {icon}
      </button>
      <AnimatePresence>
        {open && (
          <Panel
            id={id}
            onKeyDown={(e) => {
              const list = Array.from(
                root.current?.querySelectorAll<HTMLButtonElement>(
                  '[role="menuitem"]:not(:disabled)',
                ) ?? [],
              );
              const i = list.indexOf(
                document.activeElement as HTMLButtonElement,
              );
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                close(true);
              } else if (
                ["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)
              ) {
                e.preventDefault();
                list[
                  e.key === "Home"
                    ? 0
                    : e.key === "End"
                      ? list.length - 1
                      : (i + (e.key === "ArrowDown" ? 1 : -1) + list.length) %
                        list.length
                ]?.focus();
              }
            }}
          >
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  close(true);
                  item.onSelect();
                }}
              >
                {item.label}
              </button>
            ))}
          </Panel>
        )}
      </AnimatePresence>
    </div>
  );
}
