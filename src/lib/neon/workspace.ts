import "server-only";
import type postgres from "postgres";
import { z } from "zod";
import { neonAuth } from "./auth";
import { asUser, database } from "./database";
import { redeem } from "./invite";
import { ready } from "./readiness";
import { pipelinePageSchema } from "../pipeline";
import { statusSchema, businessSchema, followUpSchema } from "../domain";

type Workspace = {
  id: string;
  name: string;
  role: string;
  setup: { modules: string[] } | null;
};
type Tx = postgres.TransactionSql;

// The account bridge and plan lookup require elevated access. All CRM operations
// run after switching role, inside this same transaction, including mutations.
async function withWorkspace<T>(run: (tx: Tx, org: Workspace) => Promise<T>) {
  if (!(await ready())) throw Error("Unavailable");
  const { data, error } = await neonAuth().getSession({
    // The installed server SDK compares the serialized query value before reading its cache.
    query: { disableCookieCache: "true" },
  });
  if (error) throw Error("Unavailable");
  if (!data) return null;
  if (
    data.user.email.toLowerCase() !==
    process.env.WEBSITE_TEST_RECIPIENT?.toLowerCase()
  )
    throw Error("Invite required");
  return database().begin(async (tx) => {
    const id = await redeem((sql, params) => tx.unsafe(sql, params), data.user);
    const [plan] = await tx`select organization_id from private.portal_plans
      where user_id=${id} and (expires_at is null or expires_at>now())`;
    if (!plan) throw Error("Invite required");
    return asUser(tx, id, crypto.randomUUID(), async () => {
      const [org] = await tx<
        Workspace[]
      >`select o.id,o.name,m.role,public.portal_setup(o.id) as setup
        from public.organizations o join public.organization_members m on o.id=m.organization_id
        where o.id=${plan.organization_id} and m.user_id=auth.uid() and public.portal_access()`;
      if (!org) throw Error("Invite required");
      return run(tx, org);
    });
  });
}

export const filters = z.object({
  view: z
    .enum(["playbook", "leads", "pipeline", "unavailable", "command"])
    .catch("command"),
  query: z.string().trim().max(160).catch(""),
  page: z.coerce.number().int().min(1).max(100000).catch(1),
  stage: statusSchema.optional().catch(undefined),
});
type Lead = {
  id: string;
  name: string;
  status: string;
  location: string;
  due: string | null;
  revision: string;
};
export function readWorkspace({
  view,
  query,
  page,
  stage,
}: z.infer<typeof filters>) {
  return withWorkspace(async (tx, org) => {
    const [counts] = await tx<
      { total: number; due: number; qualified: number }[]
    >`select count(*)::int as total,
      count(*) filter(where next_follow_up<=current_date and status not in ('Won','Lost','Suppressed'))::int as due,
      count(*) filter(where status='Qualified')::int as qualified from public.leads where organization_id=${org.id} and deleted_at is null`;
    const pipeline =
      view === "pipeline"
        ? pipelinePageSchema.parse(
            (
              await tx`select public.pipeline_page(${org.id},${tx.json({ query, page, stage: stage ?? "" })}) as board`
            )[0].board,
          )
        : null;
    const daily = view === "playbook";
    const size = daily ? 25 : 12;
    const rows =
      view === "leads" || daily
        ? await tx<Lead[]>`
      select l.id,b.name,l.status,b.location,l.next_follow_up::text as due,l.updated_at::text as revision
      from public.leads l join public.businesses b on b.organization_id=l.organization_id and b.id=l.business_id
      where l.organization_id=${org.id} and l.deleted_at is null
      and position(lower(${query}::text) in lower(b.name||' '||b.location||' '||b.industry))>0
      and (not ${daily}::boolean or (l.next_follow_up<=current_date and l.status not in ('Won','Lost','Suppressed')))
      order by l.next_follow_up nulls last,b.name,l.id limit ${size + 1} offset ${(page - 1) * size}`
        : [];
    return {
      org,
      counts,
      pipeline,
      leads: rows.slice(0, size),
      more: rows.length > size,
    };
  });
}

const change = z.discriminatedUnion("op", [
  businessSchema
    .pick({ name: true, industry: true, location: true })
    .extend({ op: z.literal("create"), next_follow_up: followUpSchema }),
  z.object({
    op: z.literal("follow"),
    id: z.uuid(),
    revision: z.string().max(64),
    next_follow_up: followUpSchema,
  }),
]);
export function writeWorkspace(form: FormData) {
  const input = change.parse(Object.fromEntries(form));
  return withWorkspace(async (tx, org) => {
    if (org.role !== "owner") throw Error("Owner required");
    if (input.op === "create") {
      await tx`select public.create_prospect(${tx.json({ ...input, organization_id: org.id })})`;
    } else {
      const rows =
        await tx`update public.leads set next_follow_up=${input.next_follow_up}
        where organization_id=${org.id} and id=${input.id} and deleted_at is null
        and updated_at::text=${input.revision} returning id`;
      if (!rows.length) return "refresh";
    }
    return "saved";
  });
}
