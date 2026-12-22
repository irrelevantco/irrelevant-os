import "server-only";
import { views, access } from "./navigation";
import { trashListSchema, restoreLeadSchema } from "../lead-trash";
import type postgres from "postgres";
import { z } from "zod";
import { cookies } from "next/headers";
import { NEON_AUTH_SESSION_COOKIE_NAME } from "@neon/auth/server";
import { verifiedUser } from "./callback";
import { asUser, database } from "./database";
import { redeem } from "./invite";
import { ready } from "./readiness";
import { pipelinePageSchema } from "../pipeline";
import { statusSchema, businessSchema, followUpSchema } from "../domain";

type Workspace = {
  id: string;
  name: string;
  role: string;
  operator: boolean;
  setup: { modules: string[] } | null;
};
type Tx = postgres.TransactionSql;

// The account bridge and plan lookup require elevated access. All CRM operations
// run after switching role, inside this same transaction, including mutations.
async function withWorkspace<T>(run: (tx: Tx, org: Workspace) => Promise<T>) {
  if (!(await ready())) throw Error("Unavailable");
  const session = (await cookies()).get(NEON_AUTH_SESSION_COOKIE_NAME);
  if (!session?.value) return null;
  const user = await verifiedUser(session.value);
  if (!user) return null;
  return database().begin(async (tx) => {
    const id = await redeem((sql, params) => tx.unsafe(sql, params), user);
    const [plan] =
      await tx`select organization_id,plan from private.portal_plans
      where user_id=${id} and (expires_at is null or expires_at>now())`;
    if (!plan) throw Error("Invite required");
    return asUser(tx, id, crypto.randomUUID(), async () => {
      const [org] = await tx<
        Workspace[]
      >`select o.id,o.name,m.role,public.portal_setup(o.id) as setup
        from public.organizations o join public.organization_members m on o.id=m.organization_id
        where o.id=${plan.organization_id} and m.user_id=auth.uid() and public.portal_access()`;
      if (!org) throw Error("Invite required");
      return run(tx, {
        ...org,
        operator: org.role === "owner" && plan.plan === "operator",
      });
    });
  });
}

export const filters = z.object({
  view: z.enum(views).catch("command"),
  day: z.iso
    .date()
    .refine((d) => d >= "1900-01-01" && d <= "2100-12-31")
    .optional()
    .catch(undefined),
  query: z.string().trim().max(160).catch(""),
  page: z.coerce.number().int().min(1).max(100000).catch(1),
  stage: statusSchema.optional().catch(undefined),
});
type Lead = {
  id: string;
  name: string;
  status: string;
  location: string;
  industry: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  businessRevision: string;
  due: string | null;
  revision: string;
};
export function readWorkspace({
  view,
  query,
  page,
  stage,
  day,
}: z.infer<typeof filters>) {
  return withWorkspace(async (tx, org) => {
    if (
      view !== "unavailable" &&
      !access(view, org.role === "owner", org.operator)
    )
      throw Error("Unavailable");
    const trash =
      view === "trash"
        ? trashListSchema.parse(
            (
              await tx`select public.list_lead_trash(${org.id},${page}) as list`
            )[0].list,
          )
        : null;
    const start = day ?? new Date().toISOString().slice(0, 10);
    const calendar =
      view === "schedule"
        ? await tx<
            {
              id: string;
              name: string;
              kind: string;
              start: string;
              end: string;
            }[]
          >`
      select id,name,kind,to_char(starts_at at time zone 'UTC','YYYY-MM-DD HH24:MI') as start,
       to_char(ends_at at time zone 'UTC','YYYY-MM-DD HH24:MI') as "end" from (
        select m.id,b.name,m.kind,m.starts_at,m.ends_at from public.sales_meetings m
        join public.leads l on (l.organization_id,l.id)=(m.organization_id,m.lead_id)
        join public.businesses b on (b.organization_id,b.id)=(l.organization_id,l.business_id)
        where m.organization_id=${org.id} and l.deleted_at is null and m.status<>'cancelled'
        union all
        select s.id,e.name,'shift',s.starts_at,s.ends_at from public.company_shifts s
        join public.company_employees e on (e.organization_id,e.id)=(s.organization_id,s.employee_id)
        where s.organization_id=${org.id} and s.status='scheduled'
      ) events where starts_at < ((${start}::date+7)::timestamp at time zone 'UTC')
        and ends_at > (${start}::timestamp at time zone 'UTC') order by starts_at,id`
        : null;
    type Entry = { id: string; title: string; detail: string };
    const entries =
      view === "studio"
        ? await tx<
            Entry[]
          >`select id,name as title,client as detail from public.studio_projects where organization_id=${org.id} order by updated_at desc,id limit 13 offset ${(page - 1) * 12}`
        : view === "company"
          ? await tx<
              Entry[]
            >`select id,name as title,department as detail from public.company_employees where organization_id=${org.id} and status='active' order by name,id limit 13 offset ${(page - 1) * 12}`
          : view === "activity"
            ? await tx<
                Entry[]
              >`select id,entity_type as title,action||' · '||created_at::date::text as detail from public.audit_events where organization_id=${org.id} order by created_at desc,id limit 13 offset ${(page - 1) * 12}`
            : view === "outreach"
              ? await tx<
                  Entry[]
                >`select d.id,b.name as title,concat_ws(chr(10),d.email_draft,d.call_script) as detail from public.outreach_drafts d
       join public.leads l on (l.organization_id,l.id)=(d.organization_id,d.lead_id)
       join public.businesses b on (b.organization_id,b.id)=(l.organization_id,l.business_id)
       where d.organization_id=${org.id} and l.deleted_at is null and (d.email_draft<>'' or d.call_script<>'') order by d.updated_at desc,d.id limit 13 offset ${(page - 1) * 12}`
              : null;
    const [counts] = await tx<
      {
        total: number;
        due: number;
        qualified: number;
        drafts: number;
        projects: number;
      }[]
    >`select count(*)::int as total,
      (select count(*)::int from public.outreach_drafts d join public.leads l on (l.organization_id,l.id)=(d.organization_id,d.lead_id)
       where d.organization_id=${org.id} and l.deleted_at is null and (d.email_draft<>'' or d.call_script<>'')) as drafts,
      (select count(*)::int from public.studio_projects where organization_id=${org.id}) as projects,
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
      select l.id,b.name,l.status,b.location,b.industry,b.email,b.phone,b.website,b.updated_at::text as "businessRevision",l.next_follow_up::text as due,l.updated_at::text as revision
      from public.leads l join public.businesses b on b.organization_id=l.organization_id and b.id=l.business_id
      where l.organization_id=${org.id} and l.deleted_at is null
      and position(lower(${query}::text) in lower(b.name||' '||b.location||' '||b.industry))>0
      and (not ${daily}::boolean or (l.next_follow_up<=current_date and l.status not in ('Won','Lost','Suppressed')))
      order by l.next_follow_up nulls last,b.name,l.id limit ${size + 1} offset ${(page - 1) * size}`
        : [];
    return {
      org,
      counts,
      trash,
      calendar,
      start,
      entries,
      pipeline,
      leads: rows.slice(0, size),
      more: rows.length > size,
    };
  });
}

export const change = z.discriminatedUnion("op", [
  restoreLeadSchema.extend({ op: z.literal("restore") }),
  z.object({
    op: z.literal("trash"),
    id: z.uuid(),
    revision: z.string().min(1).max(64),
    business: z.string().min(1).max(160),
    confirmed: z.literal("yes"),
  }),
  businessSchema.pick({ name: true, industry: true, location: true }).extend({
    op: z.literal("edit"),
    id: z.uuid(),
    revision: z.string().max(64),
    businessRevision: z.string().max(64),
  }),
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
export async function writeWorkspace(form: FormData) {
  const input = change.parse(Object.fromEntries(form));
  return withWorkspace(async (tx, org) => {
    if (org.role !== "owner") throw Error("Owner required");
    if (input.op === "trash" || input.op === "restore") {
      if (input.op === "trash") {
        const [match] =
          await tx`select l.id from public.leads l join public.businesses b
          on (l.organization_id,l.business_id)=(b.organization_id,b.id)
          where l.organization_id=${org.id} and l.id=${input.id} and l.deleted_at is null
          and b.name=${input.business} and l.updated_at::text=${input.revision} for share of b`;
        if (!match) return "refresh";
      }
      const revision =
        input.op === "trash" ? input.revision : input.expected_updated_at;
      await tx`select public.change_lead_trash(${org.id},${input.id},${input.op === "restore"},${revision}::timestamptz)`;
      return input.op === "trash" ? "deleted" : "restored";
    }
    if (input.op === "edit") {
      const [lead] =
        await tx`select business_id from public.leads where organization_id=${org.id} and id=${input.id} and deleted_at is null and updated_at::text=${input.revision} for update`;
      if (!lead) return "refresh";
      const changed =
        await tx`update public.businesses set name=${input.name},industry=${input.industry},location=${input.location}
        where organization_id=${org.id} and id=${lead.business_id} and updated_at::text=${input.businessRevision} returning id`;
      return changed.length ? "saved" : "refresh";
    }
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
