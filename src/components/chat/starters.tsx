"use client";
import { useState } from "react";
import { AnimatePresence, motion, useIsPresent } from "motion/react";
import { useReducedMotion } from "@/components/interaction/preferences";
import { ChevronLeft, ChevronRight, ArrowUpRight } from "lucide-react";
import { useAgent } from "./provider";
import { STARTERS } from "@/lib/chat/contracts";
const titles = [
  "Research the right opportunity",
  "Prepare a considered introduction",
  "See what is slowing the pipeline",
];
function Suggestion({
  index,
  direction,
}: {
  index: number;
  direction: number;
}) {
  const agent = useAgent();
  const present = useIsPresent();
  const reduce = useReducedMotion();
  return (
    <motion.article
      className="ir-starter-slide"
      inert={!present}
      aria-hidden={!present}
      custom={direction}
      variants={{
        enter: (d: number) => ({
          x: reduce ? 0 : `${d * 100}%`,
          opacity: reduce ? 0 : 1,
        }),
        center: { x: 0, opacity: 1 },
        exit: (d: number) => ({
          x: reduce ? 0 : `${-d * 100}%`,
          opacity: reduce ? 0 : 1,
        }),
      }}
      initial="enter"
      animate="center"
      exit="exit"
      transition={{ duration: reduce ? 0 : 0.32, ease: [0.16, 1, 0.3, 1] }}
    >
      <p className="eyebrow text-muted-foreground">
        {index === 0 ? "Research" : index === 1 ? "Outreach" : "Operations"}
      </p>
      <h3>{titles[index]}</h3>
      <button
        type="button"
        className="ir-text-button"
        disabled={agent.busy}
        onClick={() => void agent.submit(STARTERS[index])}
      >
        {STARTERS[index]}
        <ArrowUpRight size={14} />
      </button>
    </motion.article>
  );
}
export function AgentStarters() {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  return (
    <section className="ir-starters" aria-label="Agent starter suggestions">
      <div className="ir-starter-viewport">
        <AnimatePresence initial={false} custom={direction}>
          <Suggestion key={index} index={index} direction={direction} />
        </AnimatePresence>
      </div>
      <div className="ir-starter-navigation">
        <button
          type="button"
          className="ir-icon-button"
          aria-label="Previous suggestion"
          onClick={() => {
            setDirection(-1);
            setIndex((i) => (i + 2) % 3);
          }}
        >
          <ChevronLeft size={16} />
        </button>
        <span aria-live="polite">{index + 1} / 3</span>
        <button
          type="button"
          className="ir-icon-button"
          aria-label="Next suggestion"
          onClick={() => {
            setDirection(1);
            setIndex((i) => (i + 1) % 3);
          }}
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </section>
  );
}
