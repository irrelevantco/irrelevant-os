"use client";
import { type ComponentProps } from "react";
import { motion, useReducedMotion } from "motion/react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";
export function StudioButton({
  busy = false,
  success = false,
  variant = "primary",
  children,
  className,
  disabled,
  ...props
}: Omit<ComponentProps<typeof motion.button>, "children"> & {
  children: React.ReactNode;
  busy?: boolean;
  success?: boolean;
  variant?: "primary" | "outline" | "ghost";
}) {
  const reduce = useReducedMotion();
  return (
    <motion.button
      {...props}
      tabIndex={props.tabIndex ?? 0}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      initial={false}
      whileHover={reduce || busy || disabled ? undefined : { scale: 1.02 }}
      whileTap={reduce || busy || disabled ? undefined : { scale: 0.97 }}
      transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
      className={cn("studio-button", `studio-button-${variant}`, className)}
    >
      {busy ? (
        <LoaderCircle size={14} className="studio-spinner" />
      ) : success ? (
        <motion.svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <motion.path
            d="m5 12 4 4L19 6"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: reduce ? 0.15 : 0.22 }}
          />
        </motion.svg>
      ) : null}
      <span>{children}</span>
    </motion.button>
  );
}
