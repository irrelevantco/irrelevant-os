import { easternClock as clock } from "@/lib/neon/eastern";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { readWorkspace } from "@/lib/neon/workspace";
type Week = NonNullable<Awaited<ReturnType<typeof readWorkspace>>>;
export function Calendar({
  calendar,
  start,
  reviewing,
  action,
}: Pick<Week, "calendar" | "start"> & {
  reviewing: boolean;
  action?: (form: FormData) => Promise<void>;
}) {
  function date(offset: number) {
    const d = new Date(start + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + offset);
    return d.toISOString().slice(0, 10);
  }
  return (
    <>
      <div className="flex gap-2 flex-wrap">
        {[-7, -1, 0, 1, 7].map((offset, i) => (
          <Button key={offset} asChild variant={offset ? "outline" : "default"}>
            <Link
              href={
                "/portal?view=schedule" +
                (reviewing ? "&card=workflows&step=3" : "") +
                (offset ? "&day=" + date(offset) : "")
              }
            >
              {
                [
                  "Previous week",
                  "Previous day",
                  "Today",
                  "Next day",
                  "Next week",
                ][i]
              }
            </Link>
          </Button>
        ))}
      </div>
      <p>
        Meetings and shifts in Eastern time.{" "}
        <Link className="underline" href="/portal?view=prep">
          Choose a business to book an agreed call
        </Link>{" "}
        or call{" "}
        <a className="underline" href="tel:+18145047100">
          (814) 504-7100
        </a>{" "}
        to arrange a booking.
      </p>
      <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 7 }, (_, i) => {
          const d = date(i),
            events = calendar?.filter(
              (e) => e.start.slice(0, 10) <= d && e.end > d + " 00:00",
            );
          return (
            <section
              key={d}
              className="surface-glass p-4 rounded-3xl space-y-3 wrap-anywhere"
            >
              <h3 className="font-semibold">
                {new Date(d + "T00:00:00Z").toLocaleDateString("en-US", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  timeZone: "UTC",
                })}
              </h3>
              {events?.length ? (
                events.map((e) => (
                  <div key={e.kind + e.id} className="border-t pt-2">
                    <p>
                      {e.start.startsWith(d) ? clock(e.start) : "Midnight"} –{" "}
                      {e.end.startsWith(d) ? clock(e.end) : "Midnight"}
                    </p>
                    <p>
                      {e.name} · {e.kind}
                    </p>
                    {action && e.cancellable && (
                      <details className="pb-desk">
                        <summary>Cancel</summary>
                        <form action={action}>
                          <input type="hidden" name="task" value="cancel" />
                          <input type="hidden" name="id" value={e.id} />
                          <label>
                            <input
                              required
                              type="checkbox"
                              name="confirmation"
                              value="yes"
                            />{" "}
                            Cancel this {e.kind} with {e.name}? No message will
                            be sent.
                          </label>
                          <Button>Confirm cancellation</Button>
                        </form>
                      </details>
                    )}
                  </div>
                ))
              ) : (
                <p>No events</p>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
