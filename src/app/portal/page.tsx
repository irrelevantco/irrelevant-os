import "../workspace-cards.css";
import { z } from "zod";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { Recap } from "@/components/workspace/recap";
import { Sequence } from "@/components/interaction/sequence";
import { Button } from "@/components/ui/button";
import { Tide } from "@/components/workspace/tide";
import { neonAuth } from "@/lib/neon/auth";
import { database } from "@/lib/neon/database";
import { ready, configured, missingSettings } from "@/lib/neon/readiness";
import { previewOrigin, previewWorkspace } from "@/lib/neon/preview";
import { filters, readWorkspace, writeWorkspace } from "@/lib/neon/workspace";
import Setup from "../setup/page";
export const dynamic = "force-dynamic";

async function requestLink(form: FormData) {
  "use server";
  const email = String(form.get("email")).trim().toLowerCase();
  try {
    if (!(await ready())) throw Error();
    if (z.email().safeParse(email).success) {
      const approved =
        await database()`select 1 from auth.preview_invites i left join private.portal_plans p on p.user_id=i.account where i.email=${email} and
      ((i.account is null and i.expires_at>now()) or (p.user_id is not null and (p.expires_at is null or p.expires_at>now())))`;
      if (approved.length) {
        const result = await neonAuth().signIn.magicLink({
          email,
          callbackURL: previewOrigin + "/portal",
        });
        if (result.error) throw Error();
      }
    }
  } catch {
    redirect("/portal?issue=1");
  }
  redirect("/portal?requested=1");
}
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
async function save(form: FormData) {
  "use server";
  const outcome = await writeWorkspace(form).catch(() => null);
  redirect("/portal?view=leads&result=" + (outcome ?? "failed"));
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
  const { view, query, page, stage } = filters.parse(params);
  if (!configured()) {
    console.warn("Portal settings to review", missingSettings().join(", "));
    return <Setup />;
  }
  const result = await readWorkspace({ view, query, page, stage }).catch(
    () => false as const,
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
        <form action={requestLink} className="space-y-5">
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
          {params.issue && (
            <p role="alert">
              {params.issue === "browser"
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
  const { org, counts, pipeline, leads, more } = result;
  // Only log a validated view name after an authenticated, authorized read.
  // Never log the user, query, session or any workspace fields.
  if (view !== "unavailable" && org.role === "owner")
    console.info("Portal owner read completed", view);
  const href = (n: number, s?: string) =>
    "/portal?" +
    new URLSearchParams({ view, query, page: String(n), stage: s ?? "" });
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
    <div className="workspace-shell surface-canvas min-h-screen">
      <Tide />
      <main id="main" className="mx-auto max-w-5xl space-y-6 p-4 md:p-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="editorial text-3xl wrap-anywhere">{org.name}</h1>
          <form action={signOut}>
            <Button variant="outline">Sign out</Button>
          </form>
        </header>
        <nav className="flex flex-wrap gap-2">
          {["Command", "Playbook", "Leads", "Pipeline"].map((label) => (
            <Button
              asChild
              key={label}
              variant={view === label.toLowerCase() ? "default" : "outline"}
            >
              <Link
                prefetch={false}
                href={"/portal?view=" + label.toLowerCase()}
              >
                {label}
              </Link>
            </Button>
          ))}
        </nav>
        {view === "unavailable" && (
          <p>
            This part of the workspace isn’t available yet. Contact iRRELEVANT
            CO for help.
          </p>
        )}
        {view === "command" && (
          <>
            <Recap
              featured
              chapters={[
                {
                  label: "Leads",
                  count: counts.total,
                  detail: "All active businesses in your workspace.",
                  href: "/portal?view=leads",
                  action: "Explore leads",
                },
                {
                  label: "Follow-ups",
                  count: counts.due,
                  detail: "Conversations due today or earlier.",
                  href: "/portal?view=playbook",
                  action: "Open Playbook",
                },
                {
                  label: "Qualified",
                  count: counts.qualified,
                  detail: "Businesses at the qualified stage.",
                  href: "/portal?view=pipeline",
                  action: "View pipeline",
                },
              ]}
            />
            {org.setup?.modules?.length ? (
              <p>{org.setup.modules.join(" · ")}</p>
            ) : null}
          </>
        )}
        {(view === "leads" || view === "pipeline") && (
          <form action="/portal" className="flex items-end gap-3">
            <input type="hidden" name="view" value={view} />
            <label className="grow">
              Business, industry or location
              <input
                className={field}
                name="query"
                maxLength={160}
                defaultValue={query}
              />
            </label>
            <Button>Search</Button>
          </form>
        )}
        {view === "leads" && params.result && (
          <p role="status">
            {params.result === "saved"
              ? "Saved."
              : params.result === "refresh"
                ? "This lead changed. Review its latest details before trying again."
                : "We couldn’t save your change. Check the details and try again."}
          </p>
        )}
        {view === "leads" && org.role === "owner" && (
          <details className="surface-glass rounded-3xl p-5">
            <summary className="cursor-pointer py-3">Add a business</summary>
            <form action={save}>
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
          </details>
        )}
        {(view === "leads" || view === "playbook") && (
          <>
            {view === "playbook" && (
              <h2 className="text-2xl">Follow-ups due</h2>
            )}
            {leads.length ? (
              <Sequence key={view + page + query}>
                {leads.map((l) => (
                  <article className="space-y-4" key={l.id}>
                    <h2 className="editorial text-3xl wrap-anywhere">
                      {l.name}
                    </h2>
                    <p>
                      {l.location} · {l.status}
                    </p>
                    {org.role === "owner" ? (
                      <form action={save} className="space-y-4">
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
