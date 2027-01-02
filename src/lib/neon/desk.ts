import type postgres from "postgres";
import { z } from "zod";
import { easternDay } from "./eastern";
import { fees } from "../website/intake";
type Tx = postgres.TransactionSql;
const id = z.uuid(),
  short = z.string().trim().min(1).max(100);
const lead = { id, revision: z.string().min(1).max(64) };
export const deskChange = z.discriminatedUnion("task", [
  z.object({ task: z.literal("hot"), ...lead, flag: z.enum(["on", "off"]) }),
  z.object({
    task: z.literal("draft"),
    ...lead,
    stamp: z.string().max(64),
    email: z.string().trim().max(12000),
    script: z.string().trim().max(6000),
  }),
  z.object({
    task: z.literal("call"),
    ...lead,
    key: id,
    outcome: z.enum([
      "No Answer",
      "Left Voicemail",
      "Booked 15-Min Spotlight",
      "Not Interested",
    ]),
  }),
  z.object({
    task: z.literal("meeting"),
    ...lead,
    key: id,
    day: z.iso.date(),
    time: z.iso.time({ precision: -1 }),
    confirmed: z.literal("yes"),
    note: z.string().trim().min(10).max(2000),
    kind: z.enum(["call", "meeting"]),
  }),
  z.object({ task: z.literal("phone"), ...lead }),
  z.object({
    task: z.literal("review"),
    ...lead,
    version: z.coerce.number().int().nonnegative(),
    pillar: z.enum(["Digital Presence", "Social Presence", "Customer Growth"]),
    observation: z.string().trim().max(3000),
    recommendation: z.string().trim().max(3000),
    source: z.union([z.literal(""), z.url({ protocol: /^https?$/ }).max(2048)]),
  }),
  z.object({
    task: z.literal("growth"),
    ...lead,
    version: z.coerce.number().int().nonnegative(),
    offer: z.string().trim().max(1000),
  }),
  z.object({
    task: z.literal("reply"),
    id,
    revision: z.string().min(1).max(64),
    choice: z.enum(["interested", "not_now"]),
    date: z.union([z.literal(""), z.iso.date()]),
  }),
  z.object({
    task: z.literal("employee"),
    name: short,
    detail: z.string().trim().max(100),
  }),
  z.object({
    task: z.literal("project"),
    name: short,
    detail: z.string().trim().max(100),
  }),
  z.object({
    task: z.literal("record"),
    view: z.enum(["company", "studio"]),
    id: z.string().min(1).max(64),
    revision: short,
    name: short,
    detail: z.string().trim().max(100),
  }),
  z.object({ task: z.literal("cancel"), id, confirmation: z.literal("yes") }),
  z.object({ task: z.literal("read"), id }),
  z.object({
    task: z.literal("workflow"),
    step: z.enum(["1", "2", "3"]),
    day: z.iso.date(),
    flag: z.enum(["on", "off"]),
  }),
  z.object({
    task: z.literal("offer"),
    client: id,
    tier: z.enum(["launch", "transfer", "operator"]),
    note: z.string().trim().max(800),
  }),
]);
export async function saveDesk(
  tx: Tx,
  org: { id: string; operator: boolean; role: string },
  form: FormData,
) {
  if (org.role !== "owner") throw Error("Owner required");
  const input = deskChange.parse(Object.fromEntries(form)),
    o = org.id;
  const saved = "saved" as const,
    refresh = "refresh" as const;
  switch (input.task) {
    case "record": {
      const rows =
        input.view === "company"
          ? await tx`update public.company_employees set name=${input.name},department=${input.detail} where organization_id=${o} and id=${id.parse(input.id)} and xmin::text=${input.revision} returning id`
          : await tx`update public.studio_projects set name=${input.name},client=${input.detail},updated_at=now() where organization_id=${o} and id=${input.id} and xmin::text=${input.revision} returning id`;
      return rows.length ? saved : refresh;
    }
    case "cancel": {
      const [event] =
        await tx`select id from public.sales_meetings where organization_id=${o} and id=${input.id} and starts_at>now() and status='agreed' and provider_event_id is null`;
      if (!event) return refresh;
      await tx`select public.cancel_sales_meeting(${o},${tx.json({ id: input.id })})`;
      return saved;
    }
    case "employee":
      await tx`insert into public.company_employees(organization_id,name,department) values(${o},${input.name},${input.detail})`;
      return saved;
    case "project":
      await tx`insert into public.studio_projects(organization_id,id,name,client) values(${o},${crypto.randomUUID().replaceAll("-", "")},${input.name},${input.detail})`;
      return saved;
    case "offer": {
      if (!org.operator) throw Error("Operator required");
      const [c] =
        await tx`select business from public.delivery_clients() where org=${input.client}`;
      if (!c) return refresh;
      const [setup, monthly] = fees[input.tier];
      const summary = [
        c.business,
        input.tier,
        "$" + setup + " setup",
        "$" + monthly + "/mo",
        input.note,
      ]
        .filter(Boolean)
        .join(" · ");
      await tx`insert into public.portal_work(organization_id,kind,item,detail) values(${o},'offer',${crypto.randomUUID()},${summary})`;
      return saved;
    }
    case "workflow": {
      if (input.day !== easternDay()) return refresh;
      const item = input.day + "-" + input.step;
      if (input.flag === "on")
        await tx`insert into public.portal_work(organization_id,kind,item) values(${o},'workflow',${item}) on conflict do nothing`;
      else
        await tx`delete from public.portal_work where organization_id=${o} and kind='workflow' and item=${item}`;
      return saved;
    }
    case "read":
      await tx`insert into public.portal_work(organization_id,kind,item) select ${o},'read',id::text from public.delivery_activity() where id=${input.id} and mail is not null on conflict do nothing`;
      return saved;
    case "reply": {
      const [t] =
        await tx`select latest_gmail_message_id from public.lead_reply_threads where organization_id=${o} and id=${input.id} and updated_at::text=${input.revision} and reviewed_at is null`;
      if (!t) return refresh;
      await tx`select public.reply_control(${o},${tx.json({ op: "disposition", id: input.id, message: t.latest_gmail_message_id, choice: input.choice, date: input.date || null })})`;
      return saved;
    }
  }
  await tx`select pg_advisory_xact_lock(hashtextextended('crm:'||${o}::text,0))`;
  const [row] =
    await tx`select next_follow_up::text as due,public.portal_callable(organization_id,id) as allowed from public.leads where organization_id=${o} and id=${input.id} and updated_at::text=${input.revision} and deleted_at is null for update`;
  if (!row) return refresh;
  if (input.task === "hot" && input.flag === "off") {
    await tx`delete from public.portal_hot where organization_id=${o} and lead_id=${input.id}`;
    return saved;
  }
  if (!row.allowed) throw Error("Contact closed");
  switch (input.task) {
    case "hot":
      await tx`insert into public.portal_hot(organization_id,lead_id) values(${o},${input.id}) on conflict do nothing`;
      break;
    case "draft": {
      const [draft] =
        await tx`select 1 from public.outreach_drafts where organization_id=${o} and lead_id=${input.id} and updated_at::text=${input.stamp}`;
      if (!draft) return refresh;
      await tx`select public.save_outreach_draft(${o},${input.id},${input.email},${input.script},${row.due}::date)`;
      break;
    }
    case "phone":
      await tx`select public.reply_control(${o},${tx.json({ op: "phone", lead: input.id })})`;
      break;
    case "call":
      await tx`select public.playbook_control(${o},${tx.json({ op: "call", lead_id: input.id, outcome: input.outcome, request_key: input.key })})`;
      break;
    case "meeting": {
      const wall = input.day + " " + input.time;
      await tx`select public.save_agreed_meeting(${o},${tx.json({ lead_id: input.id, confirmed: true, kind: input.kind, agreement_note: input.note, request_key: input.key })}::jsonb || jsonb_build_object('starts_at',t,'ends_at',t+interval '15 minutes')) from (select ${wall}::timestamp at time zone 'America/New_York' as t) s`;
      break;
    }
    case "review":
    case "growth": {
      const points =
        await tx`select g.suggested_offer,p.pillar,p.observation,p.recommendation,p.source_url,p.verification_status,p.confidence,p.last_researched_date::text from public.growth_reviews g join public.growth_review_points p on (g.organization_id,g.id)=(p.organization_id,p.review_id) where g.organization_id=${o} and g.lead_id=${input.id} and g.revision=${input.version}`;
      if (points.length !== 3) return refresh;
      const updated = points.map((p) =>
        input.task === "review" && input.pillar === p.pillar
          ? {
              pillar: p.pillar,
              observation: input.observation,
              recommendation: input.recommendation,
              source_url: input.source,
              verification_status: "unverified",
              confidence: "unknown",
              last_researched_date: easternDay(),
            }
          : p,
      );
      await tx`select public.save_growth_review(${o},${input.id},${input.version},${tx.json(updated)},${input.task === "growth" ? input.offer : points[0].suggested_offer})`;
      break;
    }
  }
  return saved;
}
