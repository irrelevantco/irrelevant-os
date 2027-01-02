import "server-only";
import { saveDesk } from "./desk";
import { saveOrder } from "./work-orders";
import { deliveryData, deliveryWrite } from "./delivery";
import { easternDay } from "./eastern";
import {
  presetSchema,
  blueprintSchema,
  goalsForPreset,
  defaultNavigation,
  type Blueprint,
} from "../workspace/blueprint";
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
  preset: Blueprint["preset"] | null;
  team: Blueprint["team_size"] | null;
  revision: number;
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
      await tx`select organization_id,plan,capture_id from private.portal_plans
      where user_id=${id} and (expires_at is null or expires_at>now())`;
    if (!plan) throw Error("Invite required");
    return asUser(tx, id, crypto.randomUUID(), async () => {
      const [org] = await tx<
        Workspace[]
      >`select o.id,o.name,m.role,w.preset,w.team_size as team,coalesce(w.revision,0) as revision,public.portal_setup(o.id) as setup
        from public.organizations o join public.organization_members m on o.id=m.organization_id
        left join public.workspace_blueprints w on w.organization_id=o.id
        where o.id=${plan.organization_id} and m.user_id=auth.uid() and public.portal_access()`;
      if (!org) throw Error("Invite required");
      return run(tx, {
        ...org,
        operator:
          org.role === "owner" &&
          plan.plan === "operator" &&
          plan.capture_id === null,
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
  lane: z
    .enum(["morning", "follow", "hot", "drafts"])
    .optional()
    .catch(undefined),
  stage: statusSchema.optional().catch(undefined),
});
export type Lead = {
  hot: boolean;
  callable: boolean;
  script: string;
  draft: string;
  stamp: string;
  version: number;
  offer: string;
  points: {
    pillar: string;
    observation: string;
    recommendation: string;
    source: string;
    verification: string;
  }[];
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
  lane = "morning",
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
    const start = day ?? easternDay();
    const calendar =
      view === "schedule"
        ? await tx<
            {
              id: string;
              name: string;
              kind: string;
              start: string;
              end: string;
              cancellable: boolean;
            }[]
          >`
      select id,name,kind,cancellable,to_char(starts_at at time zone 'America/New_York','YYYY-MM-DD HH24:MI') as start,
       to_char(ends_at at time zone 'America/New_York','YYYY-MM-DD HH24:MI') as "end" from (
        select m.id,b.name,m.kind,m.starts_at,m.ends_at,m.status='agreed' and m.starts_at>now() and m.provider_event_id is null as cancellable from public.sales_meetings m
        join public.leads l on (l.organization_id,l.id)=(m.organization_id,m.lead_id)
        join public.businesses b on (b.organization_id,b.id)=(l.organization_id,l.business_id)
        where m.organization_id=${org.id} and l.deleted_at is null and m.status<>'cancelled'
        union all
        select k.id,b.name,'booking',k.starts_at,k.ends_at,false from public.lead_bookings k
        join public.leads l on (l.organization_id,l.id)=(k.organization_id,k.lead_id)
        join public.businesses b on (b.organization_id,b.id)=(l.organization_id,l.business_id)
        where k.organization_id=${org.id} and l.deleted_at is null and k.status='confirmed'
        union all
        select s.id,e.name,'shift',s.starts_at,s.ends_at,false from public.company_shifts s
        join public.company_employees e on (e.organization_id,e.id)=(s.organization_id,s.employee_id)
        where s.organization_id=${org.id} and s.status='scheduled'
      ) events where starts_at < ((${start}::date+7)::timestamp at time zone 'America/New_York')
        and ends_at > (${start}::timestamp at time zone 'America/New_York') order by starts_at,id`
        : null;
    type Entry = {
      revision?: string;
      reviewed?: boolean;
      id: string;
      title: string;
      detail: string;
    };
    let entries: Entry[] | null = null;
    if (view === "studio")
      entries = await tx<
        Entry[]
      >`select id,xmin::text as revision,name as title,client as detail from public.studio_projects where organization_id=${org.id} order by updated_at desc,id limit 13 offset ${(page - 1) * 12}`;
    if (view === "company")
      entries = await tx<
        Entry[]
      >`select id,xmin::text as revision,name as title,department as detail from public.company_employees where organization_id=${org.id} and status='active' order by name,id limit 13 offset ${(page - 1) * 12}`;
    if (view === "activity")
      entries = await tx<
        Entry[]
      >`select id,entity_type as title,action||' · '||created_at::date::text as detail from public.audit_events where organization_id=${org.id} and position(lower(${query}::text) in lower(entity_type||' '||action))>0 order by created_at desc,id limit 13 offset ${(page - 1) * 12}`;
    if (view === "replies")
      entries = await tx<
        Entry[]
      >`select t.id,t.updated_at::text as revision,t.reviewed_at is not null as reviewed,b.name as title,concat_ws(' · ',t.channel,t.received_at::date,t.subject,nullif(t.snippet,'')) as detail
 from public.lead_reply_threads t join public.leads l on (l.organization_id,l.id)=(t.organization_id,t.lead_id)
 join public.businesses b on (b.organization_id,b.id)=(l.organization_id,l.business_id)
 where t.organization_id=${org.id} and l.deleted_at is null and t.classification='genuine'
 order by t.reviewed_at nulls first,t.received_at desc,t.id limit 13 offset ${(page - 1) * 12}`;
    const [counts] = await tx<
      {
        total: number;
        due: number;
        qualified: number;
        drafts: number;
        projects: number;
        review: number;
        booked: number;
        calls: number;
        summary: {
          qualified: number;
          open_value_cents: number;
          by_status: Record<string, number>;
        };
        estimated: number;
      }[]
    >`select count(*)::int as total,public.crm_summary(${org.id}) as summary,
 count(estimated_value_cents) filter(where status not in ('Won','Lost','Suppressed'))::int as estimated,
 (select count(*)::int from public.lead_reply_threads t join public.leads l on (l.organization_id,l.id)=(t.organization_id,t.lead_id)
 where t.organization_id=${org.id} and l.deleted_at is null and t.classification='genuine' and t.reviewed_at is null) as review,
 (select count(*)::int from public.lead_bookings k join public.leads l on (l.organization_id,l.id)=(k.organization_id,k.lead_id)
 where k.organization_id=${org.id} and l.deleted_at is null and k.status='confirmed' and k.ends_at>now()) as booked,
 (select count(*)::int from public.sales_meetings m join public.leads l on (l.organization_id,l.id)=(m.organization_id,m.lead_id)
 where m.organization_id=${org.id} and l.deleted_at is null and m.kind='call' and m.status in ('agreed','scheduled') and m.ends_at>now()) as calls,
      (select count(*)::int from public.outreach_drafts d join public.leads l on (l.organization_id,l.id)=(d.organization_id,d.lead_id)
       where d.organization_id=${org.id} and l.deleted_at is null and public.portal_callable(l.organization_id,l.id) and (d.email_draft<>'' or d.call_script<>'')) as drafts,
      (select count(*)::int from public.studio_projects where organization_id=${org.id}) as projects,
      count(*) filter(where next_follow_up<=(now() at time zone 'America/New_York')::date and status not in ('Won','Lost','Suppressed'))::int as due,
      count(*) filter(where status='Qualified')::int as qualified from public.leads where organization_id=${org.id} and deleted_at is null`;
    const recent =
      view === "command"
        ? await tx<
            {
              id: string;
              name: string;
              status: string;
              revision: string;
              due: string | null;
            }[]
          >`
 select l.id,b.name,l.status,l.updated_at::text as revision,l.next_follow_up::text as due
 from public.leads l join public.businesses b on (b.organization_id,b.id)=(l.organization_id,l.business_id)
 where l.organization_id=${org.id} and l.deleted_at is null order by l.updated_at desc,l.id limit 5`
        : [];
    const pipeline =
      view === "pipeline"
        ? pipelinePageSchema.parse(
            (
              await tx`select public.pipeline_page(${org.id},${tx.json({ query, page, stage: stage ?? "" })}) as board`
            )[0].board,
          )
        : null;
    const daily = view === "playbook";
    const desk = ["prep", "outreach", "research", "grow"].includes(view);
    const size = daily ? 25 : 12;
    const work =
      org.role === "owner" &&
      ["notifications", "workflows", "offer"].includes(view)
        ? await tx<
            { kind: string; item: string; detail: string }[]
          >`select kind,item,detail from public.portal_work where organization_id=${org.id} and user_id=auth.uid() and kind=${view === "notifications" ? "read" : view === "offer" ? "offer" : "workflow"} order by saved_at desc`
        : [];
    const [totals] = daily
      ? await tx<
          { hot: number; follow: number; morning: number }[]
        >`select count(*) filter(where h.lead_id is not null)::int as hot,count(l.next_follow_up)::int as follow,count(*) filter(where l.next_follow_up<=${easternDay()}::date or (l.next_follow_up is null and l.status in ('Discovered','Qualified','Researching','Ready for Outreach')))::int as morning from public.leads l left join public.portal_hot h on (h.organization_id,h.lead_id)=(l.organization_id,l.id) where l.organization_id=${org.id} and l.deleted_at is null and public.portal_callable(l.organization_id,l.id)`
      : [];

    const rows =
      view === "leads" || daily || desk
        ? await tx<Lead[]>`
      select l.id,b.name,l.status,b.location,b.industry,b.email,b.phone,b.website,
      h.lead_id is not null as hot,public.portal_callable(l.organization_id,l.id) as callable,
      d.call_script as script,d.email_draft as draft,d.updated_at::text as stamp,g.revision as version,g.suggested_offer as offer,
      coalesce((select jsonb_agg(jsonb_build_object('pillar',p.pillar,'observation',p.observation,'recommendation',p.recommendation,'source',p.source_url,'verification',p.verification_status) order by p.pillar)
       from public.growth_review_points p where (p.organization_id,p.review_id)=(g.organization_id,g.id)),'[]'::jsonb) as points,
      b.updated_at::text as "businessRevision",l.next_follow_up::text as due,l.updated_at::text as revision
      from public.leads l join public.businesses b on b.organization_id=l.organization_id and b.id=l.business_id
      left join public.portal_hot h on (h.organization_id,h.lead_id)=(l.organization_id,l.id)
      left join public.outreach_drafts d on (d.organization_id,d.lead_id)=(l.organization_id,l.id)
      left join public.growth_reviews g on (g.organization_id,g.lead_id)=(l.organization_id,l.id)
      where l.organization_id=${org.id} and l.deleted_at is null
      and position(lower(${query}::text) in lower(b.name||' '||b.location||' '||b.industry))>0
      and (not ${daily || desk}::boolean or public.portal_callable(l.organization_id,l.id))
      and (not ${daily}::boolean or case ${lane}::text
        when 'hot' then h.lead_id is not null
        when 'follow' then l.next_follow_up is not null
        when 'drafts' then d.email_draft<>'' or d.call_script<>''
        else l.next_follow_up<=${easternDay()}::date or (l.next_follow_up is null and l.status in ('Discovered','Qualified','Researching','Ready for Outreach')) end)
      order by case when ${daily} then h.lead_id is not null end desc,
      case when ${desk} then d.updated_at end desc,l.next_follow_up nulls last,b.name,l.id limit ${size + 1} offset ${(page - 1) * size}`
        : [];
    if (view === "outreach")
      entries = rows.map((l) => ({
        id: l.id,
        title: l.name,
        detail: [l.draft, l.script].join("\n"),
      }));
    return {
      org,
      work,
      totals,
      desk,
      delivery: await deliveryData(tx, view, org.id),
      counts,
      recent,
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
  z.object({
    op: z.literal("preset"),
    preset: presetSchema,
    team: blueprintSchema.shape.team_size,
    revision: z.coerce.number().int().nonnegative(),
  }),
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
  if (form.has("task"))
    return withWorkspace((tx, org) => saveDesk(tx, org, form));
  const input = change.parse(Object.fromEntries(form));
  return withWorkspace(async (tx, org) => {
    if (org.role !== "owner") throw Error("Owner required");
    if (input.op === "preset") {
      // Keep existing navigation, identity and goals intact when changing business type.
      if (input.revision) {
        const rows =
          await tx`update public.workspace_blueprints set preset=${input.preset},team_size=${input.team},revision=revision+1,updated_at=now()
          where organization_id=${org.id} and revision=${input.revision} returning revision`;
        return rows.length ? "saved" : "refresh";
      }
      const goals = goalsForPreset(input.preset);
      const rows =
        await tx`insert into public.workspace_blueprints(organization_id,preset,team_size,goals,navigation)
     values(${org.id},${input.preset},${input.team},${goals},${tx.json(defaultNavigation(goals, input.preset))})
     on conflict (organization_id) do nothing returning revision`;
      return rows.length ? "saved" : "refresh";
    }
    if (input.op === "trash" || input.op === "restore") {
      if (input.op === "trash") {
        // Serialize with reply booking and Trash before checking the newer booking table.
        await tx`select pg_advisory_xact_lock(hashtextextended('agent:'||${org.id}::text,0))`;
        const [match] =
          await tx`select l.id from public.leads l join public.businesses b
          on (l.organization_id,l.business_id)=(b.organization_id,b.id)
          where l.organization_id=${org.id} and l.id=${input.id} and l.deleted_at is null
          and b.name=${input.business} and l.updated_at::text=${input.revision} for share of b`;
        if (!match) return "refresh";
        const [booking] =
          await tx`select id from public.lead_bookings where organization_id=${org.id} and lead_id=${input.id}
        and (status in ('pending','unknown_outcome') or (status='confirmed' and ends_at>now())) limit 1`;
        if (booking) return "booked";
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

export async function saveDelivery(form: FormData) {
  return withWorkspace((tx, org) => deliveryWrite(tx, org, form));
}

export async function saveWorkOrder(form: FormData) {
  return withWorkspace((tx, org) => saveOrder(tx, org, form));
}
