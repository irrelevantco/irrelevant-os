import { AddRecord, LeadDesk, Lanes, Hidden } from "./desk";
import { easternDay } from "@/lib/neon/eastern";
import { Delivery } from "./delivery";
import { SupportLinks } from "@/components/support-links";
import "../workspace-cards.css";
import { revalidatePath } from "next/cache";
import {
  sections,
  availability,
  views,
  roadmapStatus,
} from "@/lib/neon/navigation";
import "./portal.css";
import { SignInForm } from "./sign-in-form";
import { BackToCommand } from "./trail";
import {
  Rail,
  DeleteLead,
  WorkspacePicker,
  Agent,
  NewBusiness,
  AddFirstBusiness,
} from "./controls";
import { Calendar } from "./calendar";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { DailyReview } from "./review";
import { reviewReturn } from "@/lib/neon/command";
import { Command } from "./command";
import { PRESETS } from "@/lib/workspace/blueprint";
import { Sequence } from "@/components/interaction/sequence";
import { Button } from "@/components/ui/button";
import { Tide } from "@/components/workspace/tide";
import { neonAuth } from "@/lib/neon/auth";
import { configured, missingSettings } from "@/lib/neon/readiness";
import { previewOrigin, previewWorkspace } from "@/lib/neon/preview";
import { filters, readWorkspace, writeWorkspace } from "@/lib/neon/workspace";
import Setup from "../setup/page";
export const dynamic = "force-dynamic";

async function signOut() {
  "use server";
  if (configured()) {
    try {
      const result = await neonAuth().signOut();
      if (result.error) throw Error();
    } catch {
      redirect("/portal?issue=1");
    }
  }
  redirect("/portal");
}
async function save(back: string, form: FormData) {
  "use server";
  if (
    form.get("task") === "workflow" &&
    /^(1|2|3)$/.test(String(form.get("step")))
  )
    back = "/portal?view=workflows&card=workflows&step=" + form.get("step");
  const outcome = await writeWorkspace(form).catch(() => null);
  if (outcome) revalidatePath("/portal");
  redirect(back + "&result=" + (outcome ?? "failed"));
}

const field = "block w-full rounded-xl border p-3 mt-2";
export default async function Preview({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!previewWorkspace()) notFound();
  if (process.env.RENDER_EXTERNAL_URL === previewOrigin) {
    // Runtime settings may differ from those supplied to the build.
    const missing = [
      "WEBSITE_NOTIFY_TO",
      "WEBSITE_MAIL_FROM",
      "RESEND_API_KEY",
      "PORTAL_INVITE_EMAIL",
      "PORTAL_COMPANY",
      "PORTAL_PLAN",
    ].filter((name) => !process.env[name]?.trim());
    if (missing.length)
      console.info("Portal runtime missing", missing.join(", "));
    else console.info("Portal runtime settings present");
  }
  const params = await searchParams;
  const {
    view,
    query,
    page,
    stage,
    day,
    lane = "morning",
  } = filters.parse(params);
  if (!configured()) {
    console.warn("Portal settings to review", missingSettings().join(", "));
    return <Setup />;
  }
  const result = await readWorkspace({
    view,
    query,
    page,
    stage,
    day,
    lane,
  }).catch((error: unknown) => {
    if (error instanceof Error && error.message === "Unavailable")
      redirect("/portal");
    return false as const;
  });
  if (params.signedIn && !result)
    console.info(
      "Portal return",
      result === false ? "workspace unavailable" : "session not retained",
    );
  if (result === false)
    return (
      <AuthShell
        eyebrow="Workspace access"
        title="We couldn’t open your workspace."
        description="Check your invitation and try again."
      >
        <Link className="underline" href="/portal">
          Try again
        </Link>
        <SupportLinks />
        <form action={signOut}>
          <Button variant="outline">Sign out</Button>
        </form>
      </AuthShell>
    );
  if (!result)
    return (
      <AuthShell
        eyebrow="iRRELEVANT CO."
        title="Welcome back."
        description="Use the email address on your invitation."
      >
        <SignInForm>
          <input type="hidden" name="view" value={view} />
          {typeof params.card === "string" && (
            <input type="hidden" name="card" value={params.card} />
          )}
          {typeof params.step === "string" && (
            <input type="hidden" name="step" value={params.step} />
          )}
          {(params.issue || params.signedIn) && (
            <p role="alert">
              {params.signedIn
                ? "We couldn’t keep you signed in. Allow cookies for this site, then request a new link."
                : params.issue === "browser"
                  ? "Open your email link in the browser where you requested it. If you switched browsers, request a new link here."
                  : "We couldn’t complete sign-in. Request a fresh link and open it in this browser."}
            </p>
          )}
          {params.requested && (
            <p>
              If your invitation is active, check your inbox. Open the sign-in
              link in this browser.
            </p>
          )}
        </SignInForm>
      </AuthShell>
    );
  const {
    org,
    counts,
    pipeline,
    leads,
    more,
    trash,
    entries,
    calendar,
    start,
  } = result;
  // Only log a validated view name after an authenticated, authorized read.
  // Never log the user, query, session or any workspace fields.
  if (availability(view) !== "Pending" && org.role === "owner")
    console.info("Portal owner read completed", view);
  const step = typeof params.step === "string" ? params.step : undefined;
  const previous = reviewReturn(view, step);
  const href = (n: number, s?: string) =>
    "/portal?" +
    new URLSearchParams({
      view,
      query,
      page: String(n),
      ...(view === "playbook" ? { lane } : {}),
      ...(day ? { day } : {}),
      stage: s ?? "",
      ...(previous ? { card: "workflows", step: step! } : {}),
    });
  const today = easternDay();
  const back = save.bind(null, href(page));
  const owner = org.role === "owner";
  const listSearch =
    result.desk ||
    view === "playbook" ||
    view === "activity" ||
    view === "pipeline";
  const card = typeof params.card === "string" ? params.card : undefined;
  function firstAction() {
    const empty = !counts.total;
    const search = !!query && (view === "pipeline" || view === "leads");
    return (
      <section className="surface-glass rounded-3xl p-5 space-y-3">
        <p>
          {search
            ? "No matching businesses."
            : view === "studio"
              ? "No projects yet. Call us to plan your first video."
              : view === "replies"
                ? "No replies yet. Check who needs a call."
                : view === "playbook"
                  ? "No follow-ups due. Set the next call date in Leads."
                  : empty
                    ? "Add your first business to start tracking calls."
                    : "Nothing to show here yet."}
        </p>
        {search ? (
          <Button asChild>
            <Link href={"/portal?view=" + view}>Clear search</Link>
          </Button>
        ) : view === "studio" ? (
          <Button asChild>
            <a href="tel:+18145047100">Call about a project</a>
          </Button>
        ) : empty && owner ? (
          <AddFirstBusiness />
        ) : empty ? (
          <a className="underline" href="tel:+18145047100">
            Call for setup help
          </a>
        ) : (
          <Button asChild>
            <Link
              href={
                view === "replies"
                  ? "/portal?view=playbook"
                  : "/portal?view=leads"
              }
            >
              {view === "replies" ? "Open today’s calls" : "Open Leads"}
            </Link>
          </Button>
        )}
      </section>
    );
  }
  function pager(n: number, next: boolean, s?: string) {
    return (
      <div className="flex gap-4 items-center">
        {n > 1 && (
          <Button asChild variant="outline">
            <Link href={href(n - 1, s)}>Back</Link>
          </Button>
        )}
        <span>Page {n}</span>
        {next && (
          <Button asChild>
            <Link href={href(n + 1, s)}>Next</Link>
          </Button>
        )}
      </div>
    );
  }
  return (
    <div className="workspace-shell surface-canvas portal-shell">
      <Tide />
      <div className="portal-top">
        <Rail current={view} org={org} counts={counts} />
        <WorkspacePicker org={org} save={back} />
        <form className="portal-signout" action={signOut}>
          <Button variant="outline" className="rounded-full">
            Sign out
          </Button>
        </form>
      </div>
      {org.operator && <Agent />}
      <main
        data-card-scroll
        key={JSON.stringify([view, page, query, stage, day, lane])}
        id="main"
        className="mx-auto w-full space-y-4 p-4 md:px-8"
      >
        <h1 className="sr-only">{org.name}</h1>
        <div className="portal-links">
          {" "}
          <form action="/portal" className="portal-search">
            <Hidden
              values={{
                view: listSearch ? view : "leads",
                ...(view === "playbook" ? { lane } : {}),
                ...(previous ? { card: "workflows", step: step! } : {}),
              }}
            />
            <input
              name="query"
              type="search"
              aria-label={
                view === "activity" ? "Find an action" : "Find a business"
              }
              placeholder={
                view === "activity" ? "Find an action" : "Find a business"
              }
              maxLength={160}
              defaultValue={view === "leads" || listSearch ? query : ""}
              key={view + query}
            />
            <Button variant="ghost">Search</Button>
          </form>
          {owner && (
            <NewBusiness>
              {" "}
              <form action={save.bind(null, "/portal?view=leads")}>
                <input name="op" type="hidden" value="create" />
                <Sequence questions>
                  <label>
                    Business name
                    <input
                      className={field}
                      name="name"
                      minLength={2}
                      maxLength={160}
                      required
                    />
                  </label>
                  <label>
                    Industry
                    <select
                      name="industry"
                      className={field}
                      required
                      defaultValue=""
                    >
                      <option value="" disabled>
                        Choose a business type
                      </option>
                      {[
                        "Cleaning",
                        "Heating & cooling",
                        "Landscaping",
                        "Painting",
                        "Pressure washing",
                        "Carpet care",
                        "Food & drink",
                        "Retail",
                        "Health & wellness",
                        "Photo & creative",
                        "Hardware",
                        "Farm",
                        "Other",
                      ].map((name) => (
                        <option key={name}>{name}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Location
                    <input
                      className={field}
                      name="location"
                      minLength={2}
                      maxLength={160}
                      required
                    />
                  </label>
                  <div className="space-y-4">
                    <label>
                      Follow-up date (optional)
                      <input
                        className={field}
                        name="next_follow_up"
                        type="date"
                      />
                    </label>
                    <Button>Add business</Button>
                  </div>
                </Sequence>
              </form>
            </NewBusiness>
          )}
          {view === "command" ? (
            <time>
              {new Date().toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric",
                timeZone: "America/New_York",
              })}
            </time>
          ) : previous ? (
            <Link className="command-back" href={previous}>
              ← Back to daily review
            </Link>
          ) : (
            <BackToCommand org={org.id} card={card} />
          )}
          <a
            className="portal-call"
            aria-label="Call Nate at (814) 504-7100"
            href="tel:+18145047100"
          >
            Call Nate
          </a>
        </div>
        {params.result && (
          <p role="status">
            {params.result === "booked" ? (
              "Resolve the booking before moving this business to Trash."
            ) : params.result === "deleted" ? (
              <>
                Moved to Trash.{" "}
                <Link className="underline" href="/portal?view=trash">
                  Open Trash to restore
                </Link>
              </>
            ) : params.result === "restored" ? (
              "Restored to Leads."
            ) : params.result === "saved" ? (
              "Saved."
            ) : params.result === "refresh" ? (
              "The details changed. Review them before trying again."
            ) : (
              "Couldn’t save. Check the details, availability and any contact restrictions, then try again."
            )}
          </p>
        )}
        {view !== "command" && (
          <h2 className="editorial text-3xl">
            {sections[view]}
            {trash ? " · " + trash.count : ""}
          </h2>
        )}
        {result.delivery && (
          <Delivery
            action={back}
            work={result.work}
            view={view}
            data={result.delivery}
            staff={org.operator}
          />
        )}
        {view === "roadmap" && org.operator && (
          <section className="surface-glass rounded-3xl p-5">
            <ul className="divide-y divide-white/15">
              {views
                .filter((v) => v !== "unavailable" && v !== "roadmap")
                .map((v) => (
                  <li
                    key={v}
                    className="flex flex-wrap justify-between gap-2 py-3"
                  >
                    {availability(v) === "Pending" ? (
                      <span>{sections[v]}</span>
                    ) : (
                      <Link className="underline" href={"/portal?view=" + v}>
                        {sections[v]}
                      </Link>
                    )}
                    <span>{roadmapStatus(v)}</span>
                  </li>
                ))}
            </ul>
          </section>
        )}
        {availability(view) === "Pending" && (
          <section className="surface-glass p-6 rounded-3xl space-y-3">
            <p>{sections[view]} isn’t available in this workspace yet.</p>
            {view === "requests" && (
              <>
                <p>Website requests are handled separately.</p>
                <SupportLinks />
              </>
            )}
          </section>
        )}
        {["settings", "workspace", "onboarding"].includes(view) && (
          <section className="surface-glass rounded-3xl p-6 space-y-4 wrap-anywhere">
            <h3 className="text-xl">
              {org.name} · {org.role}
            </h3>
            <p>Access by invitation. Need help getting back in?</p>
            <SupportLinks />
            {view === "settings" && <p>Gmail and PC Worker are unavailable.</p>}
            <p>Custom tabs · {org.setup?.modules?.join(" · ") || "None set"}</p>
            <p>
              Business type ·{" "}
              {org.preset ? PRESETS[org.preset].label : "Not set"}
            </p>
            {owner && <WorkspacePicker org={org} save={back} />}
            <p>Custom tab editing isn’t available here yet.</p>
          </section>
        )}
        {view === "workflows" && (
          <>
            <p>
              Daily review ·{" "}
              {result.work.filter((w) => w.item.startsWith(today + "-")).length}{" "}
              of 3 complete today
            </p>
            <DailyReview
              action={owner ? back : undefined}
              today={today}
              done={result.work.map((w) => w.item)}
              step={step}
              key={step}
            />
          </>
        )}
        {calendar && (
          <Calendar
            action={owner ? back : undefined}
            calendar={calendar}
            start={start}
            reviewing={!!previous}
          />
        )}
        {owner && (view === "company" || view === "studio") && (
          <AddRecord action={back} view={view} />
        )}
        {entries && !result.desk && (
          <>
            {entries.length ? (
              <Sequence key={view + page}>
                {entries.slice(0, 12).map((e) => (
                  <article key={e.id} className="space-y-3 wrap-anywhere">
                    <h3 className="editorial text-2xl">{e.title}</h3>
                    <p className="whitespace-pre-wrap">{e.detail}</p>
                    {owner && (view === "studio" || view === "company") && (
                      <AddRecord action={back} view={view} record={e} />
                    )}
                    {view === "replies" &&
                      owner &&
                      (e.reviewed ? (
                        <p>Reviewed</p>
                      ) : (
                        <form className="pb-desk" action={back}>
                          <Hidden
                            values={{
                              task: "reply",
                              id: e.id,
                              revision: e.revision!,
                            }}
                          />
                          <label>
                            Follow up later · choose a future date except Sunday
                            <input type="date" min={today} name="date" />
                          </label>
                          <div className="flex gap-3 flex-wrap">
                            <Button name="choice" value="interested">
                              Interested · follow up today
                            </Button>
                            <Button name="choice" value="not_now">
                              Save for later
                            </Button>
                          </div>
                        </form>
                      ))}
                  </article>
                ))}
              </Sequence>
            ) : ["studio", "replies"].includes(view) ? (
              firstAction()
            ) : (
              <p>No records to show.</p>
            )}
            {pager(page, entries.length > 12)}
          </>
        )}
        {trash && (
          <>
            <Button asChild variant="outline">
              <Link href="/portal?view=leads">Back to Leads</Link>
            </Button>
            {trash.leads.map((l) => (
              <form
                key={l.id}
                action={save.bind(
                  null,
                  href(page > 1 && trash.leads.length === 1 ? page - 1 : page),
                )}
                className="surface-glass rounded-3xl p-5 flex flex-wrap justify-between items-center gap-3"
              >
                <span className="wrap-anywhere">
                  {l.business_name} · Removed {l.deleted_at.slice(0, 10)}
                </span>
                <input type="hidden" name="op" value="restore" />
                <input type="hidden" name="id" value={l.id} />
                <input
                  type="hidden"
                  name="expected_updated_at"
                  value={l.updated_at}
                />
                <Button>Restore</Button>
              </form>
            ))}
            {pager(page, trash.count > page * 25)}
          </>
        )}
        {view === "command" && (
          <Command
            org={org.id}
            initial={card}
            owner={owner}
            recent={result.recent}
            counts={counts}
            save={back}
          />
        )}
        {(view === "leads" || view === "playbook" || result.desk) && (
          <>
            {view === "playbook" && (
              <>
                <Lanes
                  totals={result.totals}
                  lane={lane}
                  drafts={counts.drafts}
                  step={step}
                />
                <p className="sr-only">
                  {lane === "morning"
                    ? "Today’s 25 calls · Hot leads first, then due and new businesses."
                    : lane === "follow"
                      ? "Follow-ups · Earliest date first"
                      : lane === "hot"
                        ? "Flagged for personal attention"
                        : "Saved drafts and scripts"}
                </p>
              </>
            )}
            {leads.length ? (
              <Sequence key={JSON.stringify([view, page, query, lane])}>
                {leads.map((l) => (
                  <article
                    className="pb-business space-y-4 wrap-anywhere"
                    key={l.id}
                  >
                    <h2 className="editorial text-3xl wrap-anywhere">
                      {l.hot && (
                        <span className="hot-star" aria-label="Hot lead">
                          ★{" "}
                        </span>
                      )}
                      {l.name}
                    </h2>
                    <p>
                      {l.industry} · {l.location} · {l.status}
                    </p>
                    <LeadDesk
                      l={l}
                      owner={owner}
                      view={view}
                      action={back}
                      lane={lane}
                    />
                    <details className="wrap-anywhere">
                      <summary className="cursor-pointer min-h-11">
                        Business details
                      </summary>
                      <p>{l.email || "No email on file"}</p>
                      <p>{l.phone || "No phone on file"}</p>
                      <p>{l.website}</p>
                      {owner && (
                        <form
                          key={l.businessRevision}
                          action={back}
                          className="mt-4"
                        >
                          <input type="hidden" name="op" value="edit" />
                          <input type="hidden" name="id" value={l.id} />
                          <input
                            type="hidden"
                            name="revision"
                            value={l.revision}
                          />
                          <input
                            type="hidden"
                            name="businessRevision"
                            value={l.businessRevision}
                          />
                          <Sequence questions>
                            <label>
                              Business name
                              <input
                                className={field}
                                name="name"
                                defaultValue={l.name}
                                minLength={2}
                                maxLength={160}
                                required
                              />
                            </label>
                            <label>
                              Industry
                              <input
                                className={field}
                                name="industry"
                                defaultValue={l.industry}
                                minLength={2}
                                maxLength={100}
                                required
                              />
                            </label>
                            <div className="space-y-4">
                              <label>
                                Location
                                <input
                                  className={field}
                                  name="location"
                                  defaultValue={l.location}
                                  minLength={2}
                                  maxLength={160}
                                  required
                                />
                              </label>
                              <Button>Save business</Button>
                            </div>
                          </Sequence>
                        </form>
                      )}
                    </details>
                    {org.role === "owner" ? (
                      <form action={back} className="space-y-4">
                        <input type="hidden" name="op" value="follow" />
                        <input type="hidden" name="id" value={l.id} />
                        <input
                          type="hidden"
                          name="revision"
                          value={l.revision}
                        />
                        <label>
                          Follow-up date
                          <input
                            className={field}
                            type="date"
                            name="next_follow_up"
                            defaultValue={l.due ?? ""}
                          />
                        </label>
                        <Button>Save follow-up</Button>
                      </form>
                    ) : (
                      <p>{l.due ?? "No follow-up scheduled"}</p>
                    )}
                    {owner && !result.desk && (
                      <DeleteLead
                        id={l.id}
                        name={l.name}
                        revision={l.revision}
                        action={save.bind(
                          null,
                          href(
                            page > 1 && !more && leads.length === 1
                              ? page - 1
                              : page,
                          ),
                        )}
                      />
                    )}
                  </article>
                ))}
              </Sequence>
            ) : view === "playbook" && counts.total ? (
              <div className="surface-glass p-5">
                <p>No matching calls in this list.</p>
                <Link className="underline" href="/portal?view=leads">
                  Open Leads to flag a business or set a date
                </Link>
              </div>
            ) : (
              firstAction()
            )}
            {pager(page, more)}
          </>
        )}
        {pipeline && (
          <>
            <p>{pipeline.total} businesses</p>
            {!pipeline.total && firstAction()}
            {pipeline.groups.map((g) => (
              <section
                key={g.status}
                className="surface-glass space-y-4 rounded-3xl p-6"
              >
                <h2 className="editorial text-2xl">
                  {g.status} · {g.count}
                </h2>
                {g.leads.map((l) => (
                  <p key={l.id} className="wrap-anywhere">
                    {l.business.name} · {l.business.location}
                  </p>
                ))}
                {g.pages > 1 && pager(g.page, g.page < g.pages, g.status)}
              </section>
            ))}
          </>
        )}
      </main>
    </div>
  );
}
