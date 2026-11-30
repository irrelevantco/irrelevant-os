"use client";
import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import { useReducedMotion } from "@/components/interaction/preferences";
import {
  Clapperboard,
  Users,
  Compass,
  CalendarDays,
  Settings2,
} from "lucide-react";
import type { StudioWorkflow } from "@/lib/studio/contracts";
export function StudioGallery({ workflow }: { workflow: StudioWorkflow }) {
  const [active, setActive] = useState<number | null>(null);
  const reduce = useReducedMotion();
  const panels =
    workflow === "company"
      ? [
          {
            title: "People",
            description: "Work records stay separate from CRM prospects.",
            href: "/dashboard/company#people",
            icon: Users,
          },
          {
            title: "Schedule",
            description: "Plan shifts and review conflicts before export.",
            href: "/dashboard/company#schedule",
            icon: CalendarDays,
          },
          {
            title: "Studio",
            description: "Clips, captions and local production.",
            href: "/dashboard/studio",
            icon: Clapperboard,
          },
        ]
      : [
          {
            title: "Grow",
            description: "Research, verify and prepare your next introduction.",
            href: "/dashboard/grow",
            icon: Compass,
          },
          {
            title: "Create",
            description: "Turn source footage into considered content.",
            href: "/dashboard/studio",
            icon: Clapperboard,
          },
          {
            title: workflow === "creator" ? "Workspace" : "Team",
            description:
              workflow === "creator"
                ? "Choose your working setup."
                : "People and planned shifts for your company.",
            href:
              workflow === "creator"
                ? "/dashboard/workspace"
                : "/dashboard/company",
            icon: workflow === "creator" ? Settings2 : Users,
          },
        ];
  return (
    <section aria-label="Studio shortcuts" className="mb-7">
      <div className="mb-3 flex justify-between gap-3">
        <h2 className="text-base font-semibold">Your studio</h2>
        <span className="text-xs text-muted-foreground">
          Explore a workspace
        </span>
      </div>
      <div
        className="ir-gallery"
        onPointerLeave={(e) => {
          if (!e.currentTarget.contains(document.activeElement))
            setActive(null);
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null))
            setActive(null);
        }}
      >
        {panels.map((panel, index) => {
          const Icon = panel.icon;
          const expanded = active === index;
          return (
            <motion.article
              key={panel.href}
              layout
              style={{ flexGrow: expanded ? 3 : 1 }}
              transition={{
                layout: { duration: reduce ? 0 : 0.4, ease: [0.16, 1, 0.3, 1] },
              }}
              className={`ir-gallery-panel ir-gallery-panel-${index}`}
              onPointerEnter={(e) => {
                if (e.pointerType !== "touch") setActive(index);
              }}
              onFocusCapture={() => setActive(index)}
            >
              <motion.div layout="position">
                <button
                  className="ir-gallery-trigger"
                  type="button"
                  aria-expanded={expanded}
                  aria-label={`Explore ${panel.title}`}
                  onClick={() => setActive(expanded ? null : index)}
                >
                  <Icon size={22} />
                  <strong>{panel.title}</strong>
                </button>
                <motion.div
                  className="ir-gallery-caption"
                  aria-hidden={!expanded}
                  initial={false}
                  animate={{ opacity: expanded ? 1 : 0 }}
                  transition={{ duration: reduce ? 0.08 : 0.2 }}
                >
                  <p>{panel.description}</p>
                </motion.div>
                <Link
                  className="mt-3 inline-flex min-h-11 items-center text-sm text-primary"
                  href={panel.href}
                >
                  Open {panel.title === "Create" ? "Studio" : panel.title}
                  <span aria-hidden="true"> →</span>
                </Link>
              </motion.div>
            </motion.article>
          );
        })}
      </div>
    </section>
  );
}
