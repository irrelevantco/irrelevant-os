"use client";
import { useId, useState } from "react";
import { LayoutGroup, motion } from "motion/react";
import { useReducedMotion } from "@/components/interaction/preferences";
import type { StudioWorkflow } from "@/lib/studio/contracts";
export function WorkflowToggle({ initial }: { initial: StudioWorkflow }) {
  const [value, setValue] = useState(initial);
  const id = useId();
  const reduce = useReducedMotion();
  return (
    <div>
      <p className="mb-2 text-sm">My workflow</p>
      <input type="hidden" name="workflow" value={value} />
      <LayoutGroup id={id}>
        <div
          className="ir-workflow-toggle"
          role="group"
          aria-label="My workflow"
        >
          {(["agency", "company", "creator"] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              aria-label={`${kind[0].toUpperCase() + kind.slice(1)} workflow`}
              aria-pressed={kind === value}
              onClick={() => setValue(kind)}
            >
              {kind === value && (
                <motion.span
                  aria-hidden="true"
                  layoutId="workflow-pill"
                  className="ir-workflow-pill"
                  transition={
                    reduce
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 500, damping: 40 }
                  }
                />
              )}
              {kind}
            </button>
          ))}
        </div>
      </LayoutGroup>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">
        {value === "agency"
          ? "Clients, pipeline and creative production."
          : value === "company"
            ? "Separate people records and planned shifts."
            : "Production and your private creator workspace."}{" "}
        Save to apply; permissions and existing records stay intact.
      </p>
    </div>
  );
}
