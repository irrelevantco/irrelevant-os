import "../workspace-cards.css";
import { revalidatePath } from "next/cache";
import { sections, availability } from "@/lib/neon/navigation";
import "./portal.css";
import {
  Rail,
  DeleteLead,
  WorkspacePicker,
  Agent,
  NewBusiness,
} from "./controls";
import { Calendar } from "./calendar";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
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
  const { view, query, page, stage, day } = filters.parse(params);
  if (!configured()) {
    console.warn("Portal settings to review", missingSettings().join(", "));
    return <Setup />;
  }
  const result = await readWorkspace({ view, query, page, stage, day }).catch(
    () => false as const,
  );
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
        description="Check your invitation or contact iRRELEVANT CO for help."
      >
        <Link className="underline" href="/portal">
          Try again
        </Link>
        <form action={signOut}>
          <Button variant="outline">Sign out</Button>
        </form>
      </AuthShell>
    );
  if (!result)
    return (
      <AuthShell
        eyebrow="Invitation required"
        title="Welcome back."
        description="Use the email address on your invitation."
      >
        <form action="/portal/sign-in" method="post" className="space-y-5">
          <label>
            Invited email
            <input
              className={field}
              type="email"
              name="email"
              autoComplete="email"
              required
            />
          </label>
          <Button>Send sign-in link</Button>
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
          <p>Need an invitation? Contact iRRELEVANT CO.</p>
        </form>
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
  const href = (n: number, s?: string) =>
    "/portal?" +
    new URLSearchParams({ view, query, page: String(n), stage: s ?? "" });
  const back = save.bind(null, href(page));
  const owner = org.role === "owner";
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
        <Rail current={view} org={org} counts={counts} signOut={signOut} />
        <WorkspacePicker org={org} save={back} />
        <form action="/portal" className="portal-search">
          <input type="hidden" name="view" value="leads" />
          <input
            name="query"
            type="search"
            aria-label="Find a business"
            placeholder="Find a business"
            maxLength={160}
            defaultValue={view === "leads" ? query : ""}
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
                  <input
                    className={field}
                    name="industry"
                    minLength={2}
                    maxLength={100}
                    required
                  />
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
        <form className="portal-signout" action={signOut}>
          <Button variant="outline" className="rounded-full">
            Sign out
          </Button>
        </form>
      </div>
      <Agent />
      <main
        data-card-scroll
        key={JSON.stringify([view, page, query, stage, day])}
        id="main"
        className="mx-auto max-w-5xl w-full space-y-4 p-4 md:px-8"
      >
        <h1 className="sr-only">{org.name}</h1>
        <div className="portal-links">
          <nav aria-label="Quick links" className="portal-quick">
            {["Command", "Playbook", "Leads", "Pipeline"].map((label) => (
              <Button
                asChild
                key={label}
                variant={view === label.toLowerCase() ? "default" : "outline"}
              >
                <Link
                  aria-current={
                    view === label.toLowerCase() ? "page" : undefined
                  }
                  prefetch={false}
                  href={"/portal?view=" + label.toLowerCase()}
                >
                  {label}
                </Link>
              </Button>
            ))}
          </nav>
          <div className="portal-status">
            <Link href="/portal?view=connections">Gmail · Unavailable</Link>
            <Link href="/portal?view=worker">PC Worker · Unavailable</Link>
          </div>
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
              "We couldn’t save your change. Check for upcoming meetings or work in progress and try again."
            )}
          </p>
        )}
        {view !== "command" && (
          <h2 className="editorial text-3xl">
            {sections[view]}
            {trash ? " · " + trash.count : ""}
          </h2>
        )}
        {availability(view) === "Pending" && (
          <section className="surface-glass p-6 rounded-3xl space-y-3">
            <p>{sections[view]} isn’t available in this workspace yet.</p>
            {view === "requests" && (
              <p>
                Website requests are handled separately. Contact iRRELEVANT CO.
                to check a request.
              </p>
            )}
            <Button asChild>
              <Link href="/portal">Back to Command</Link>
            </Button>
          </section>
        )}
        {["settings", "workspace", "onboarding"].includes(view) && (
          <section className="surface-glass rounded-3xl p-6 space-y-4 wrap-anywhere">
            <h3 className="text-xl">
              {org.name} · {org.role}
            </h3>
            <p>
              Access by invitation. For help getting back in, contact iRRELEVANT
              CO.
            </p>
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
              Daily review · Open each list to check your work. Automated
              workflows aren’t available here yet.
            </p>
            <Sequence>
              {(["playbook", "outreach", "schedule"] as const).map((v, i) => (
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
                    <Link href={"/portal?view=" + v}>Open {sections[v]}</Link>
                  </Button>
                </article>
              ))}
            </Sequence>
          </>
        )}
        {calendar && <Calendar calendar={calendar} start={start} />}
        {entries && (
          <>
            <p>
              View only ·{" "}
              {view === "studio"
                ? "Projects only. Asset editing and uploads aren’t available."
                : view === "outreach"
                  ? "Saved drafts and call scripts. Sending isn’t available."
                  : "Changes aren’t available here yet."}
            </p>
            {entries.length ? (
              <Sequence key={view + page}>
                {entries.slice(0, 12).map((e) => (
                  <article key={e.id} className="space-y-3 wrap-anywhere">
                    <h3 className="editorial text-2xl">{e.title}</h3>
                    <p className="whitespace-pre-wrap">{e.detail}</p>
                  </article>
                ))}
              </Sequence>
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
          <>
            <p className="text-sm font-medium">
              {new Date().toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric",
                timeZone: "America/New_York",
              })}
            </p>
            <Command
              owner={owner}
              recent={result.recent}
              counts={counts}
              save={back}
            />
          </>
        )}
        {view === "pipeline" && (
          <form action="/portal" className="flex items-center gap-2">
            <input type="hidden" name="view" value="pipeline" />
            <input
              className={field + " min-w-0"}
              aria-label="Search pipeline"
              placeholder="Search pipeline"
              name="query"
              maxLength={160}
              defaultValue={query}
            />
            <Button>Search</Button>
          </form>
        )}
        {(view === "leads" || view === "playbook") && (
          <>
            {view === "playbook" && (
              <h2 className="text-2xl">Morning 25 · Follow-ups due</h2>
            )}
            {leads.length ? (
              <Sequence key={JSON.stringify([view, page, query])}>
                {leads.map((l) => (
                  <article className="space-y-4 wrap-anywhere" key={l.id}>
                    <h2 className="editorial text-3xl wrap-anywhere">
                      {l.name}
                    </h2>
                    <p>
                      {l.industry} · {l.location} · {l.status}
                    </p>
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
                    {owner && (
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
            ) : (
              <p>
                {view === "playbook"
                  ? "No follow-ups due."
                  : "No businesses to show."}
              </p>
            )}
            {pager(page, more)}
          </>
        )}
        {pipeline && (
          <>
            <p>{pipeline.total} businesses</p>
            {pipeline.groups
              .filter((g) => g.count)
              .map((g) => (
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
