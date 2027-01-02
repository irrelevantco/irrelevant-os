import type postgres from "postgres";
import { z } from "zod";
import type { View } from "./navigation";

type Tx = postgres.TransactionSql;
const table = { jobs: "service_jobs", production: "production_orders" };
const category = z.enum(["Spotlight", "Film", "Content"]);
const changes = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("new"),
    client: z.uuid(),
    name: z.string().trim().min(1).max(120),
    due: z.iso.date(),
    category: category.optional(),
  }),
  z.object({
    action: z.literal("advance"),
    id: z.uuid(),
    status: z.enum(["planned", "in_progress"]),
  }),
]);
type Order = {
  id: string;
  name: string;
  due: string;
  status: string;
  customer: string;
};
export async function workOrders(tx: Tx, view: View, org: string) {
  if (view !== "jobs" && view !== "production") return [];
  const clientField = view === "jobs" ? "customer" : "work_center";
  return tx<
    Order[]
  >`select id,name,status,due_on::text as due,${tx(clientField)} as customer
 from public.${tx(table[view])} where organization_id=${org} order by due_on,id`;
}
export async function saveOrder(
  tx: Tx,
  org: { id: string; operator: boolean },
  form: FormData,
) {
  if (!org.operator) throw Error("Unavailable");
  const view = z.enum(["jobs", "production"]).parse(form.get("view"));
  const input = changes.parse(Object.fromEntries(form));
  if (input.action === "advance") {
    const rows =
      await tx`update public.${tx(table[view])} set status=${input.status === "planned" ? "in_progress" : "complete"}
    where id=${input.id} and organization_id=${org.id} and status=${input.status} returning id`;
    return rows.length ? "saved" : "refresh";
  }
  const [client] =
    await tx`select org from public.delivery_clients() where org=${input.client}`;
  if (!client) throw Error("Unavailable");
  if (view === "jobs") {
    await tx`insert into public.service_jobs(organization_id,name,customer,due_on)
     values(${org.id},${input.name},${input.client},${input.due})`;
  } else {
    const kind = category.parse(input.category);
    await tx`insert into public.production_orders(organization_id,name,work_center,quantity,due_on)
     values(${org.id},${input.name},${kind + ":" + input.client},1,${input.due})`;
  }
  return "saved";
}
