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

export function DailyReview({ step }: { step?: string }) {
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
        </article>
      ))}
    </Sequence>
  );
}
