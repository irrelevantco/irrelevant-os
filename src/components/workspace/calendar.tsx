"use client";
import { Children, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const dayMs = 86400000;
function stamp(date: number) {
  return new Date(date).toISOString().slice(0, 10);
}
function display(date: number, options: Intl.DateTimeFormatOptions) {
  return new Date(date).toLocaleDateString("en-US", {
    ...options,
    timeZone: "UTC",
  });
}

// Keys are Eastern civil dates. UTC arithmetic keeps the grid stable across DST.
export function Calendar({
  kind = "appointments",
  today,
  dates,
  children,
}: {
  kind?: "shifts" | "appointments";
  today: string;
  dates: string[];
  children: ReactNode;
}) {
  const [day, setDay] = useState(Date.parse(today));
  const [view, setView] = useState("Week");
  const monday = day - ((new Date(day).getUTCDay() + 6) % 7) * dayMs;
  const days = Array.from({ length: 7 }, (_, i) => monday + i * dayMs);
  const entries = Children.toArray(children);
  const visible =
    view === "All"
      ? Array.from(new Set(dates))
      : view === "Week"
        ? days.map(stamp)
        : [stamp(day)];
  const move = (d: number) =>
    setDay(day + d * (view === "Week" ? 7 : 1) * dayMs);
  return (
    <section
      className="ir-calendar"
      aria-label={kind === "shifts" ? "Shift calendar" : "Appointment calendar"}
    >
      <div className="ir-calendar-tools">
        <div className="recap-tabs">
          {["Day", "Week", "All"].map((v) => (
            <button
              type="button"
              key={v}
              aria-pressed={v === view}
              onClick={() => setView(v)}
            >
              {v}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            setDay(Date.parse(today));
            setView("Day");
          }}
        >
          Today
        </button>
      </div>
      {view !== "All" && (
        <>
          <div className="ir-date">
            <button
              type="button"
              aria-label={"Previous " + view}
              onClick={() => move(-1)}
            >
              <ChevronLeft />
            </button>
            <h2 aria-live="polite">
              {view === "Week"
                ? display(monday, { month: "short", day: "numeric" }) +
                  " – " +
                  display(days[6], {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })
                : display(day, {
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
            </h2>
            <button
              type="button"
              aria-label={"Next " + view}
              onClick={() => move(1)}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="ir-week">
            {days.map((d) => {
              const n = dates.filter((k) => k === stamp(d)).length;
              return (
                <button
                  type="button"
                  key={d}
                  aria-label={
                    display(d, { dateStyle: "full" }) +
                    ", " +
                    n +
                    " appointments"
                  }
                  aria-pressed={d === day}
                  onClick={() => {
                    setDay(d);
                    setView("Day");
                  }}
                >
                  {display(d, { weekday: "short" })}
                  <b>{new Date(d).getUTCDate()}</b>
                  <small>{n || "·"}</small>
                </button>
              );
            })}
          </div>
        </>
      )}
      <p className="my-4 text-sm text-muted-foreground">
        Eastern time · Latest 100 {kind}
      </p>
      {!dates.some((k) => visible.includes(k)) && (
        <p>No {kind} in this view.</p>
      )}
      {visible
        .filter((k) => dates.includes(k))
        .map((k) => (
          <section key={k} className="mb-4 space-y-3">
            <h3 className="font-semibold text-primary">
              {display(Date.parse(k), {
                weekday: "long",
                month: "short",
                day: "numeric",
              })}
            </h3>
            {entries.filter((_, i) => dates[i] === k)}
          </section>
        ))}
    </section>
  );
}
