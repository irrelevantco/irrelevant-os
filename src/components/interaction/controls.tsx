"use client";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { animate, motion, useMotionValue } from "motion/react";
import { useReducedMotion } from "@/components/interaction/preferences";
import { cn } from "@/lib/utils";
export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  const reduce = useReducedMotion();
  const x = useMotionValue(checked ? 16 : 0);
  useEffect(() => {
    const target = checked ? 16 : 0;
    if (reduce) {
      x.set(target);
      return;
    }
    const control = animate(x, target, {
      type: "spring",
      stiffness: 500,
      damping: 28,
    });
    const timer = setTimeout(() => {
      control.stop();
      x.set(target);
    }, 300);
    return () => {
      clearTimeout(timer);
      control.stop();
    };
  }, [checked, reduce, x]);
  return (
    <label className="ir-toggle-row">
      <span>
        <span className="block text-sm">{label}</span>
        {description && (
          <span className="mt-1 block text-xs leading-5 text-muted-foreground">
            {description}
          </span>
        )}
      </span>
      <button
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={checked}
        disabled={disabled}
        className="ir-toggle"
        onClick={() => onChange(!checked)}
      >
        <motion.span style={{ x }} />
      </button>
    </label>
  );
}
export function Checkbox({
  children,
  className,
  defaultChecked = false,
  checked: controlled,
  onChange,
  ...props
}: ComponentProps<"input"> & { children: ReactNode }) {
  const [value, setValue] = useState(Boolean(defaultChecked));
  const checked = controlled ?? value;
  const reduce = useReducedMotion();
  return (
    <label className={cn("ir-checkbox", className)}>
      <input
        {...props}
        type="checkbox"
        checked={checked}
        onChange={(e) => {
          setValue(e.currentTarget.checked);
          onChange?.(e);
        }}
      />
      <span aria-hidden="true" className="ir-checkbox-box">
        <motion.svg
          width="14"
          height="14"
          viewBox="0 0 20 20"
          fill="none"
          initial={false}
          animate={{ opacity: checked ? 1 : 0, scale: checked ? 1 : 0.7 }}
          transition={{
            duration: checked && !reduce ? 0.18 : 0,
            ease: [0.16, 1, 0.3, 1],
          }}
        >
          <path
            d="m4 10 4 4 8-8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </motion.svg>
      </span>
      <span>{children}</span>
    </label>
  );
}
const formatter = (value: number, kind: "count" | "money") =>
  kind === "count"
    ? Math.round(value).toLocaleString("en-US")
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
      }).format(Math.round(value) / 100);
export function AnimatedNumber({
  value,
  kind = "count",
}: {
  value: number;
  kind?: "count" | "money";
}) {
  const [initial] = useState(value);
  const node = useRef<HTMLSpanElement>(null);
  const number = useMotionValue(value);
  const reduce = useReducedMotion();
  useEffect(() => {
    const write = (v: number) => {
      if (node.current) node.current.textContent = formatter(v, kind);
    };
    if (reduce) {
      number.set(value);
      write(value);
      return;
    }
    const control = animate(number, value, {
      type: "spring",
      stiffness: 100,
      damping: 20,
      restDelta: 0.1,
      onUpdate: write,
    });
    return () => control.stop();
  }, [value, kind, number, reduce]);
  return (
    <span aria-label={formatter(value, kind)}>
      <span ref={node} aria-hidden="true" className="tabular-nums">
        {formatter(initial, kind)}
      </span>
    </span>
  );
}
export function useDialogMotion(
  open: boolean,
  variant: "modal" | "left" | "right" = "modal",
) {
  const ref = useRef<HTMLDialogElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let control: ReturnType<typeof animate> | undefined;
    const settle = () => {
      element.style.removeProperty("transform");
      element.style.removeProperty("opacity");
    };
    if (open) {
      element.removeAttribute("data-closing");
      element.inert = false;
      if (!element.open) element.showModal();
      control = animate(
        element,
        {
          opacity: [0, 1],
          ...(reduce
            ? {}
            : variant === "modal"
              ? { scale: [0.92, 1] }
              : { x: [variant === "left" ? "-100%" : "100%", "0%"] }),
        },
        reduce
          ? { duration: 0.1 }
          : variant === "modal"
            ? { type: "spring", stiffness: 500, damping: 32 }
            : { duration: 0.3, ease: [0.32, 0.72, 0, 1] },
      );
      void control
        .then(() => {
          if (active) {
            control?.cancel();
            settle();
          }
        })
        .catch(() => {});
      // Cap the spring settling time; no panel stays transformed after entrance.
      timer = setTimeout(
        () => {
          if (active) {
            control?.complete();
            control?.cancel();
            settle();
          }
        },
        reduce ? 100 : 300,
      );
    } else if (element.open) {
      element.setAttribute("data-closing", "");
      element.inert = true;
      control = animate(
        element,
        {
          opacity: [1, 0],
          ...(reduce
            ? {}
            : variant === "modal"
              ? { scale: [1, 0.96] }
              : { x: ["0%", variant === "left" ? "-100%" : "100%"] }),
        },
        {
          duration: reduce ? 0.1 : variant === "modal" ? 0.15 : 0.25,
          ease: [0.16, 1, 0.3, 1],
        },
      );
      timer = setTimeout(
        () => {
          if (active) {
            control?.cancel();
            settle();
            element.close();
            element.inert = false;
            element.removeAttribute("data-closing");
          }
        },
        reduce ? 100 : variant === "modal" ? 200 : 250,
      );
    }
    return () => {
      active = false;
      clearTimeout(timer);
      control?.cancel();
      settle();
    };
  }, [open, variant, reduce]);
  return ref;
}
export function Dialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const id = useId();
  const ref = useDialogMotion(open);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      className="ir-dialog"
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
      onClose={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose();
        }
      }}
    >
      <div className="mb-5 flex items-center justify-between gap-5">
        <h2 id={id} className="text-xl font-semibold">
          {title}
        </h2>
        <button
          type="button"
          className="ir-icon-button"
          aria-label={`Close ${title}`}
          onClick={onClose}
        >
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}
