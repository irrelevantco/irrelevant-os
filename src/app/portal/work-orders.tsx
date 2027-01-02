import { Hidden, type Action } from "./desk";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { saveWorkOrder } from "@/lib/neon/workspace";
import type { deliveryData } from "@/lib/neon/delivery";
import { fees, rinseDiscount } from "@/lib/website/intake";

type Data = NonNullable<Awaited<ReturnType<typeof deliveryData>>>;
const field = "block w-full min-w-0 rounded-xl border p-3 bg-black/50";
const card = "surface-glass rounded-3xl p-5 space-y-3 wrap-anywhere";
const money = (n: number) => "$" + n.toLocaleString("en-US");

export function Offer({
  clients,
  action,
  work,
}: {
  clients: Data["clients"];
  action: Action;
  work: { item: string; detail: string }[];
}) {
  return (
    <section className={card}>
      <h3 className="text-xl">Prepare a tier summary</h3>
      <p>
        Internal estimate only. Confirm the unlocked tier and any verified Rinse
        credit before quoting.
      </p>
      {work.length > 0 && (
        <details>
          <summary>Saved offers · {work.length}</summary>
          {work.map((w) => (
            <p className="p-3 whitespace-pre-wrap" key={w.item}>
              {w.detail}
            </p>
          ))}
        </details>
      )}
      {clients.map((c) => (
        <details key={c.org}>
          <summary className="cursor-pointer py-3 font-bold text-primary">
            {c.business} · {c.package}
          </summary>
          {(["launch", "transfer", "operator"] as const).map((key, i) => {
            const [setup, monthly] = fees[key];
            return (
              <details key={key} className="rounded-xl p-3 border">
                <summary className="cursor-pointer py-3">
                  Tier {i + 1} · {["Website", "OS", "Website + Film + OS"][i]}
                </summary>
                <p>Setup · {setup ? money(setup) : "No fee"}</p>
                {setup > 0 && (
                  <p>
                    Only with a verified, separate Rinse purchase ·{" "}
                    {money(setup - rinseDiscount)} setup including film.
                  </p>
                )}
                <p>
                  {money(monthly)} per month · hosting, 12 posts, up to 3 film
                  slots, Google Business Profile and social upkeep, form checks
                  and a monthly report.
                </p>
                <p>
                  First month of hosting free. You own your domain, content and
                  data. Cancel monthly service and export your data at any time.
                </p>
                <form action={action} className="space-y-3">
                  <Hidden
                    values={{ task: "offer", client: c.org, tier: key }}
                  />
                  <label>
                    Scope and next steps
                    <textarea className={field} maxLength={800} name="note" />
                  </label>
                  <Button>Save internal offer</Button>
                </form>
              </details>
            );
          })}
        </details>
      ))}
    </section>
  );
}

async function save(form: FormData) {
  "use server";
  const view = form.get("view") === "jobs" ? "jobs" : "production";
  const result = await saveWorkOrder(form).catch(() => null);
  if (result) revalidatePath("/portal");
  redirect("/portal?view=" + view + "&result=" + (result ?? "failed"));
}
export function WorkOrders({
  data,
  view,
}: {
  data: Data;
  view: "jobs" | "production";
}) {
  const production = view === "production";
  return (
    <section className="space-y-4">
      <details className={card} open={!data.orders.length}>
        <summary className="cursor-pointer py-3 text-primary font-bold">
          {production ? "Plan a production order" : "Add a job"}
        </summary>
        <form action={save} className="grid gap-4">
          <input type="hidden" name="view" value={view} />
          <input type="hidden" name="action" value="new" />
          <label>
            Client and package
            <select className={field} required name="client" defaultValue="">
              <option disabled value="">
                Choose a workspace
              </option>
              {data.clients.map((c) => (
                <option key={c.org} value={c.org}>
                  {c.business} · {c.package}
                </option>
              ))}
            </select>
          </label>
          {production && (
            <label>
              Work type
              <select className={field} name="category">
                <option>Spotlight</option>
                <option>Film</option>
                <option>Content</option>
              </select>
            </label>
          )}
          <label>
            Work to do
            <input className={field} maxLength={120} name="name" required />
          </label>
          <label>
            Due date
            <input className={field} type="date" name="due" required />
          </label>
          <Button>Save</Button>
        </form>
      </details>
      {data.orders.map((o) => {
        const client = data.clients.find(
          (c) => o.customer === c.org || o.customer.endsWith(":" + c.org),
        );
        const title = client
          ? [
              production && o.customer.split(":")[0],
              client.business,
              client.package,
            ]
              .filter(Boolean)
              .join(" · ")
          : o.customer;
        return (
          <article className={card} key={o.id}>
            <h3 className="text-xl">{o.name}</h3>
            <p>{title}</p>
            <p>
              Due {o.due} · {o.status.replaceAll("_", " ")}
            </p>
            {["planned", "in_progress"].includes(o.status) && (
              <form action={save}>
                <input type="hidden" name="view" value={view} />
                <input type="hidden" name="id" value={o.id} />
                <input type="hidden" name="status" value={o.status} />
                <input type="hidden" name="action" value="advance" />
                <Button>
                  {o.status === "planned" ? "Start work" : "Mark complete"}
                </Button>
              </form>
            )}
          </article>
        );
      })}
    </section>
  );
}
