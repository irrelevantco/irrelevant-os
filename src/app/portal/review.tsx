"use client";
import { useState } from "react";
import Link from "next/link";
import { Sequence } from "@/components/interaction/sequence";
import { Button } from "@/components/ui/button";
import { sections } from "@/lib/neon/navigation";
import {
  reviewViews,
  reviewIndex,
  reviewTarget,
  reviewURL,
} from "@/lib/neon/command";

export function DailyReview({
  step,
  today,
  done,
  action,
}: {
  step?: string;
  today: string;
  done: string[];
  action?: (form: FormData) => Promise<void>;
}) {
  const [index, setIndex] = useState(() => reviewIndex(step));
  return (
    <Sequence
      unit="Step"
      active={index}
      onStep={(i) => {
        setIndex(i);
        window.history.replaceState(null, "", reviewURL(i));
      }}
    >
      {reviewViews.map((v, i) => (
        <article key={v} className="space-y-4">
          <h3 className="text-2xl">
            {
              [
                "Who needs a follow-up?",
                "Which drafts need review?",
                "What’s on the calendar?",
              ][i]
            }
          </h3>
          <Button asChild>
            <Link href={reviewTarget(i)}>Open {sections[v]}</Link>
          </Button>
          {action && (
            <form action={action}>
              <input type="hidden" name="task" value="workflow" />
              <input type="hidden" name="day" value={today} />
              <input type="hidden" name="step" value={i + 1} />
              <Button
                variant="outline"
                name="flag"
                value={done.includes(today + "-" + (i + 1)) ? "off" : "on"}
              >
                {done.includes(today + "-" + (i + 1))
                  ? "✓ Done · Undo"
                  : "Mark reviewed"}
              </Button>
            </form>
          )}
        </article>
      ))}
    </Sequence>
  );
}
