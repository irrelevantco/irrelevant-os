import { Hidden, type Action } from "./desk";
import { Offer, WorkOrders } from "./work-orders";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { saveDelivery } from "@/lib/neon/workspace";
import type { deliveryData } from "@/lib/neon/delivery";
import type { View } from "@/lib/neon/navigation";

type Data = NonNullable<Awaited<ReturnType<typeof deliveryData>>>;
const field = "block w-full min-w-0 mt-2 rounded-xl border p-3 bg-black/50";
const panel = "surface-glass rounded-3xl p-5 space-y-3 wrap-anywhere";
const labels = {
  request: "Website request",
  done: "Request completed",
  profile: "Industry and ownership notes",
  file: "File delivered",
  approval: "Approval requested",
};

export function Delivery({
  data,
  view,
  staff,
  action,
  work,
}: {
  action: Action;
  work: { item: string; detail: string }[];
  data: Data;
  view: View;
  staff: boolean;
}) {
  const { clients, items, claims } = data;
  if (view === "offer")
    return staff ? (
      <Offer action={action} work={work} clients={clients} />
    ) : null;
  if (view === "jobs" || view === "production")
    return staff ? <WorkOrders data={data} view={view} /> : null;
  const queue = view === "operator";
  const names = new Map(clients.map((c) => [c.org, c.business]));
  const done = new Map(items.filter((e) => e.parent).map((e) => [e.parent, e]));
  async function submit(form: FormData) {
    "use server";
    const saved = await saveDelivery(form).catch(() => null);
    if (saved) revalidatePath("/portal");
    redirect("/portal?view=" + view + "&result=" + (saved ?? "failed"));
  }
  function editor(
    action: keyof typeof labels,
    label: string,
    cta: string,
    org?: string,
    parent?: string,
  ) {
    if (!clients.length) return null;
    return (
      <details className={panel}>
        <summary className="cursor-pointer text-primary font-bold py-3">
          {cta}
        </summary>
        <form action={submit} className="space-y-3">
          <input type="hidden" name="event" value={crypto.randomUUID()} />
          <input type="hidden" name="action" value={action} />
          {parent && <input type="hidden" name="parent" value={parent} />}
          {org || !staff ? (
            <input type="hidden" name="org" value={org ?? clients[0].org} />
          ) : (
            <label>
              Workspace
              <select className={field} name="org" required defaultValue="">
                <option disabled value="">
                  Choose a workspace
                </option>
                {clients.map((c) => (
                  <option key={c.org} value={c.org}>
                    {c.business} · {c.contact}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="block">
            {label}
            <textarea name="body" className={field} required maxLength={1600} />
          </label>
          {action === "file" && (
            <label className="block">
              Private HTTPS link shared with this client
              <input
                className={field}
                type="url"
                pattern="https://.*"
                name="url"
                required
                maxLength={2048}
              />
            </label>
          )}
          <Button>{cta}</Button>
        </form>
      </details>
    );
  }
  const requests = items.filter(
    (e) => e.kind === "request" && (!queue || !done.has(e.id)),
  );
  return (
    <div className="space-y-4">
      {view === "clients" &&
        clients.map((c) => (
          <article className={panel} key={c.org}>
            <h3 className="text-2xl">{c.business}</h3>
            <p>
              {c.contact} · {c.town || "Town not provided"}
            </p>
            <p>Access plan · {c.package}</p>
            <p>
              {c.spotlight
                ? "Spotlight requested · " + c.spotlight
                : "No linked Spotlight request"}
            </p>
            <p>
              {items.find((e) => e.org === c.org && e.kind === "profile")
                ?.body || "No industry or ownership notes yet."}
            </p>
            {editor(
              "profile",
              "Industry and ownership notes",
              "Update notes",
              c.org,
            )}
            {editor(
              "approval",
              "What needs approval?",
              "Request approval",
              c.org,
            )}
          </article>
        ))}
      {queue && (
        <section className={panel}>
          <h3 className="text-xl">Website claims</h3>
          {!claims.length && <p>No claims yet.</p>}
          {claims.map((c, i) => (
            <p key={i}>
              {c.business} · {c.preferred} ·{" "}
              {c.notified
                ? "Notice acknowledged"
                : "Check missing notification"}{" "}
              · {c.linked ? "Workspace linked" : "Review invitation"}
            </p>
          ))}
          {items
            .filter((e) => e.mail === "failed")
            .map((e) => (
              <p key={e.id}>
                Check failed notification · {names.get(e.org)} ·{" "}
                {labels[e.kind]}
              </p>
            ))}
          <p>
            {items.filter((e) => e.mail === "queued").length} email notices
            waiting. Sending is paused.
          </p>
        </section>
      )}
      {(view === "requests" || queue) && (
        <>
          {view === "requests" &&
            editor(
              "request",
              "What should we change?",
              "Submit a website request",
            )}
          {!requests.length && (
            <p>{queue ? "No open website requests." : "No requests yet."}</p>
          )}
          {requests.map((e) => (
            <article className={panel} key={e.id}>
              <h3>
                {names.get(e.org)} · {done.has(e.id) ? "Done" : "Open"}
              </h3>
              <p>{e.body}</p>
              {done.has(e.id) ? (
                <p>Completion note · {done.get(e.id)?.body}</p>
              ) : (
                staff &&
                editor("done", "What was completed?", "Mark done", e.org, e.id)
              )}
            </article>
          ))}
        </>
      )}
      {(view === "files" || view === "studio") && (
        <>
          <p>You own your delivered content. Open each link to save a copy.</p>
          {staff &&
            editor("file", "File name or description", "Deliver a file link")}
          {!items.some((e) => e.kind === "file") && (
            <p>No files delivered yet.</p>
          )}
          {items
            .filter((e) => e.kind === "file" && e.link)
            .map((e) => (
              <article key={e.id} className={panel}>
                <p>{names.get(e.org)}</p>
                <a
                  href={e.link!}
                  className="underline"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {e.body} ↗
                </a>
              </article>
            ))}
        </>
      )}
      {view === "notifications" && (
        <>
          <p>
            Updates appear here. Email delivery for these updates is paused.
          </p>
          {!items.some((e) => e.mail) && <p>No updates yet.</p>}
          {items
            .filter((e) => e.mail)
            .map((e) => (
              <article className={panel} key={e.id}>
                <h3>
                  {names.get(e.org)} · {labels[e.kind]}
                </h3>
                <p>{e.body}</p>
                <p>
                  {e.created_at.toLocaleDateString("en-US", {
                    timeZone: "America/New_York",
                  })}{" "}
                  · Email {e.mail}
                </p>
                {work.some((w) => w.item === e.id) ? (
                  <p>Read</p>
                ) : (
                  <form action={action}>
                    <Hidden values={{ task: "read", id: e.id }} />
                    <Button>Mark read</Button>
                  </form>
                )}
              </article>
            ))}
        </>
      )}
    </div>
  );
}
