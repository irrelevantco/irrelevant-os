import { requireContext } from "@/lib/context";
import { newYorkDay } from "@/lib/playbook/contracts";
import { playbookState } from "@/lib/playbook/server";
import type { Blueprint } from "@/lib/workspace/blueprint";
import { morning } from "@/lib/workspace/generate";
import { TaskDeck, type DailyTask } from "./task-deck";
export async function Morning({ preset }: { preset: Blueprint["preset"] }) {
  const context = await requireContext();
  const { db, organization, user } = context;
  if (context.role !== "owner") return null;
  const tasks: DailyTask[] = [];
  let offline = false;
  let failed = false;
  if (preset === "manufacturing") {
    const [orders, shifts] = await Promise.all([
      db
        .from("production_orders")
        .select("id,name,due_on")
        .eq("organization_id", organization.id)
        .in("status", ["planned", "in_progress"])
        .order("due_on")
        .limit(20),
      db
        .from("company_shifts")
        .select("id,starts_at")
        .eq("organization_id", organization.id)
        .eq("status", "scheduled")
        .gte("starts_at", new Date().toISOString())
        .order("starts_at")
        .limit(5),
    ]);
    failed = !!(orders.error || shifts.error);
    for (const o of orders.data ?? [])
      tasks.push({
        id: o.id,
        title: o.name,
        detail: "Review production · due " + o.due_on,
        action: "Review orders",
        href: `/dashboard/operations?kind=production&record=${o.id}#record-${o.id}`,
      });
    for (const s of shifts.data ?? [])
      tasks.push({
        id: s.id,
        title: "Check shift coverage",
        detail:
          new Date(s.starts_at).toLocaleString("en-US", {
            timeZone: "America/New_York",
          }) + " ET",
        action: "Review shifts",
        href: "/dashboard/company#shift-list",
      });
  } else if (preset === "creator") {
    const r = await db
      .from("studio_projects")
      .select("id,name")
      .eq("organization_id", organization.id)
      .order("updated_at", { ascending: false })
      .limit(25);
    failed = !!r.error;
    for (const p of r.data ?? [])
      tasks.push({
        id: p.id,
        title: p.name,
        detail: "Review synced project on your PC",
        action: "Open Studio",
        href: "/dashboard/studio",
      });
  } else if (preset === "staffing") {
    const r = await db
      .from("staffing_applicants")
      .select("id,name,status")
      .eq("organization_id", organization.id)
      .in("status", ["new", "contacted", "interview"])
      .order("created_at", { ascending: false })
      .limit(25);
    failed = !!r.error;
    for (const a of r.data ?? [])
      tasks.push({
        id: a.id,
        title: a.name,
        detail: "Review applicant follow-up · " + a.status,
        action: "Open applicants",
        href: `/dashboard/operations?kind=applicants&record=${a.id}#record-${a.id}`,
      });
  } else {
    const s = await playbookState(context);
    offline = s.sender.state !== "connected";
    for (const c of s.calls.filter((c) => !c.checked))
      tasks.push({
        id: "call" + c.lead_id,
        title: c.name,
        detail: "Review due follow-up",
        href: "/dashboard/leads?tab=calls",
        action: "Open follow-up calls",
      });
    if (!offline)
      for (const c of s.cards)
        tasks.push({
          id: "draft" + c.lead_id,
          title: c.name,
          detail: "Review saved draft",
          href: "/dashboard/outreach/" + c.lead_id,
          action: "Review draft",
        });
  }
  const empty = {
    manufacturing: [
      "Add a production order",
      "/dashboard/operations?kind=production",
    ],
    staffing: ["Add an applicant", "/dashboard/operations?kind=applicants"],
    creator: ["Start a project on your PC", "/dashboard/studio"],
    agency: ["Review leads", "/dashboard/leads"],
    service: ["Review leads", "/dashboard/leads"],
  }[preset];
  return (
    <TaskDeck
      key={organization.id + preset}
      scope={[organization.id, user.id, newYorkDay()].join(":")}
      title={morning[preset]}
      tasks={tasks.slice(0, 25)}
      sales={preset === "agency" || preset === "service"}
      creator={preset === "creator"}
      offline={offline}
      failed={failed}
      empty={empty}
    />
  );
}
