import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { Lead } from "@/lib/neon/workspace";
import type { View } from "@/lib/neon/navigation";
import { easternDay } from "@/lib/neon/eastern";

export type Action = (form: FormData) => Promise<void>;
export function Hidden({
  values,
}: {
  values: Record<string, string | number>;
}) {
  return (
    <>
      {Object.entries(values).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
    </>
  );
}
export function Lanes({
  lane,
  totals,
  drafts,
  step,
}: {
  lane: string;
  totals: { hot: number; follow: number; morning: number };
  drafts: number;
  step?: string;
}) {
  const items = [
    ["morning", "Morning 25", Math.min(25, totals.morning)],
    ["follow", "Follow-ups", totals.follow],
    ["hot", "Hot leads", totals.hot],
    ["drafts", "Drafts & scripts", drafts],
  ] as const;
  return (
    <nav className="pb-lanes" aria-label="Playbook lists">
      {items.map(([key, name, total]) => (
        <Link
          key={key}
          aria-current={lane === key ? "page" : undefined}
          href={
            "/portal?view=playbook&lane=" +
            key +
            (step === "1" ? "&card=workflows&step=1" : "")
          }
        >
          {name}
          <b>{total}</b>
        </Link>
      ))}
    </nav>
  );
}

export function LeadDesk({
  l,
  view,
  action,
  owner,
  lane,
}: {
  l: Lead;
  view: View;
  action: Action;
  owner: boolean;
  lane: string;
}) {
  const base = { id: l.id, revision: l.revision };
  const daily = view === "playbook";
  const prep = view === "prep";
  const writing = prep || view === "outreach" || (daily && lane === "drafts");
  if (!l.callable) return <p>Contact actions are closed for this business.</p>;
  return (
    <div className="pb-desk">
      <div className="flex flex-wrap gap-3 items-center">
        {l.phone && (
          <Button asChild>
            <a href={"tel:" + l.phone.replace(/[^0-9+]/g, "")}>
              Call {l.phone}
            </a>
          </Button>
        )}
        {owner && (
          <form action={action}>
            <Hidden
              values={{ ...base, task: "hot", flag: l.hot ? "off" : "on" }}
            />
            <Button
              variant={l.hot ? "default" : "outline"}
              aria-pressed={l.hot}
            >
              {l.hot ? "★ Hot · Remove flag" : "☆ Flag as hot"}
            </Button>
          </form>
        )}
        <span>{l.due ? "Follow up · " + l.due : "No follow-up date"}</span>
      </div>
      {(daily || prep) && l.script && (
        <blockquote className="whitespace-pre-wrap">{l.script}</blockquote>
      )}
      {owner && (daily || prep || view === "leads") && (
        <>
          <details>
            <summary>Log a call</summary>
            <form action={action}>
              <Hidden
                values={{ ...base, task: "call", key: crypto.randomUUID() }}
              />
              <label>
                Outcome
                <select name="outcome" required defaultValue="">
                  <option disabled value="">
                    Choose an outcome
                  </option>
                  {[
                    "No Answer",
                    "Left Voicemail",
                    "Booked 15-Min Spotlight",
                    "Not Interested",
                  ].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <p>
                Not Interested closes this lead and stops outreach. For a
                booking, save the agreed time separately.
              </p>
              <Button>Save call outcome</Button>
            </form>
            <form action={action}>
              <Hidden values={{ ...base, task: "phone" }} />
              <Button variant="outline">Mark replied by phone</Button>
            </form>
          </details>
          <details>
            <summary>Schedule a call or meeting</summary>
            <form action={action}>
              <Hidden
                values={{ ...base, task: "meeting", key: crypto.randomUUID() }}
              />
              <label>
                15 minutes · Eastern time
                <select name="kind">
                  <option value="call">Call</option>
                  <option value="meeting">Meeting</option>
                </select>
              </label>
              <label>
                Weekday
                <input name="day" required type="date" min={easternDay()} />
              </label>
              <label>
                Start · 7 AM to 2:45 PM
                <input
                  type="time"
                  name="time"
                  min="07:00"
                  max="14:45"
                  required
                />
              </label>
              <label>
                What did you agree on?
                <textarea
                  name="note"
                  required
                  minLength={10}
                  maxLength={2000}
                />
              </label>
              <label>
                <input type="checkbox" name="confirmed" value="yes" required />{" "}
                The business agreed to this time.
              </label>
              <Button>Save on calendar</Button>
            </form>
          </details>
        </>
      )}
      {l.stamp && (
        <details open={writing}>
          <summary>Draft & call script</summary>
          {owner ? (
            <form action={action} key={l.stamp}>
              <Hidden values={{ ...base, task: "draft", stamp: l.stamp }} />
              <label>
                Call script
                <textarea
                  name="script"
                  rows={4}
                  maxLength={6000}
                  defaultValue={l.script}
                />
              </label>
              <label>
                Email draft
                <textarea
                  name="email"
                  rows={6}
                  maxLength={12000}
                  defaultValue={l.draft}
                />
              </label>
              <p>Saving does not approve or send this message.</p>
              <Button>Save draft and script</Button>
            </form>
          ) : (
            <p className="whitespace-pre-wrap">
              {l.script}
              {"\n"}
              {l.draft}
            </p>
          )}
        </details>
      )}
      {l.points.length > 0 && (
        <details open={view === "research" || view === "grow"}>
          <summary>Research & growth</summary>
          {l.points.map((p) => (
            <details key={p.pillar}>
              <summary>
                {p.pillar} · {p.verification}
              </summary>
              {owner ? (
                <form action={action} key={l.version}>
                  <Hidden
                    values={{
                      ...base,
                      task: "review",
                      version: l.version,
                      pillar: p.pillar,
                    }}
                  />
                  <label>
                    Observation
                    <textarea
                      name="observation"
                      defaultValue={p.observation}
                      maxLength={3000}
                    />
                  </label>
                  <label>
                    Source
                    <input
                      type="url"
                      name="source"
                      defaultValue={p.source ?? ""}
                      maxLength={2048}
                    />
                  </label>
                  <label>
                    Recommendation
                    <textarea
                      name="recommendation"
                      defaultValue={p.recommendation}
                      maxLength={3000}
                    />
                  </label>
                  <p>Changes need a fresh review before outreach.</p>
                  <Button>Save research</Button>
                </form>
              ) : (
                <p>
                  {p.observation} {p.recommendation}
                </p>
              )}
            </details>
          ))}
          {owner ? (
            <form action={action} key={l.version}>
              <Hidden
                values={{ ...base, task: "growth", version: l.version }}
              />
              <label>
                Next growth opportunity
                <textarea
                  name="offer"
                  defaultValue={l.offer}
                  maxLength={1000}
                />
              </label>
              <Button>Save opportunity</Button>
            </form>
          ) : (
            <p>{l.offer}</p>
          )}
        </details>
      )}
    </div>
  );
}

export function AddRecord({
  record,
  view,
  action,
}: {
  view: "studio" | "company";
  record?: { id: string; title: string; detail: string; revision?: string };
  action: Action;
}) {
  const project = view === "studio";
  return (
    <details className="pb-desk">
      <summary>
        {record
          ? "Edit details"
          : project
            ? "Start a project"
            : "Add a team member"}
      </summary>
      <form action={action}>
        <Hidden
          values={
            record
              ? {
                  task: "record",
                  id: record.id,
                  view,
                  revision: record.revision!,
                }
              : { task: project ? "project" : "employee" }
          }
        />
        <label>
          {project ? "Project" : "Name"}
          <input
            name="name"
            defaultValue={record?.title}
            required
            maxLength={100}
          />
        </label>
        <label>
          {project ? "Client" : "Department"}
          <input name="detail" defaultValue={record?.detail} maxLength={100} />
        </label>
        <Button>Save</Button>
      </form>
    </details>
  );
}
