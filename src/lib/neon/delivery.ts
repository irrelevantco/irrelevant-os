import { workOrders } from "./work-orders";
import type postgres from "postgres";
import { z } from "zod";
import type { View } from "./navigation";

const actions = z.enum(["request", "done", "file", "profile", "approval"]);
const mutation = z.object({
  event: z.uuid(),
  org: z.uuid(),
  action: actions,
  body: z.string().trim().min(1).max(1600),
  parent: z.uuid().optional(),
  url: z
    .url({ protocol: /^https$/ })
    .max(2048)
    .optional(),
});
type Client = {
  org: string;
  business: string;
  contact: string;
  town: string | null;
  package: string;
  spotlight: string | null;
};
type Item = {
  org: string;
  id: string;
  kind: z.infer<typeof actions>;
  body: string;
  link: string | null;
  parent: string | null;
  created_at: Date;
  mail: string | null;
};
type Claim = {
  business: string;
  preferred: string;
  received: Date;
  notified: boolean;
  linked: boolean;
};
type Tx = postgres.TransactionSql;
export const deliveryViews: View[] = [
  "jobs",
  "production",
  "studio",
  "offer",
  "clients",
  "requests",
  "files",
  "notifications",
  "operator",
];
export async function deliveryData(tx: Tx, view: View, org: string) {
  if (!deliveryViews.includes(view)) return null;
  const clients = await tx<Client[]>`select * from public.delivery_clients()`;
  const items = await tx<
    Item[]
  >`select * from public.delivery_activity() order by created_at desc`;
  const claims =
    view === "operator"
      ? await tx<Claim[]>`select * from public.delivery_claims()`
      : [];
  return { clients, items, claims, orders: await workOrders(tx, view, org) };
}
export async function deliveryWrite(
  tx: Tx,
  org: { id: string; role: string; operator: boolean },
  form: FormData,
) {
  const input = mutation.parse(Object.fromEntries(form));
  if (
    org.role !== "owner" ||
    (!org.operator && (input.org !== org.id || input.action !== "request"))
  )
    throw Error("Unavailable");
  if (input.url) {
    const link = new URL(input.url);
    if (link.username || link.password || link.port)
      throw Error("Invalid link");
    input.url = link.href;
  }
  await tx`select public.delivery_add(${input.org},${input.event},${input.action},${input.body},${input.url ?? null},${input.parent ?? null})`;
  return "saved" as const;
}
