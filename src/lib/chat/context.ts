import "server-only";
import { requireContext } from "@/lib/context";
import { engineStateSchema, inventorySchema } from "@/lib/engine/contracts";
import { z } from "zod";
export type WorkspaceContext = Awaited<ReturnType<typeof requireContext>>;
export async function liveChatContext(c: WorkspaceContext, activity: boolean) {
  const { db, organization } = c;
  const signal = AbortSignal.timeout(8000);
  const [crm, sales, inventory, engine, leads, jobs, events] =
    await Promise.all([
      db.rpc("crm_summary", { org: organization.id }).abortSignal(signal),
      db
        .rpc("acquisition_state", {
          org: organization.id,
          payload: { metrics_only: true },
        })
        .abortSignal(signal),
      db.rpc("inventory_summary", { org: organization.id }).abortSignal(signal),
      db.rpc("engine_state", { org: organization.id }).abortSignal(signal),
      db
        .from("leads")
        .select(
          "id,status,research_priority,business:businesses!inner(name,industry,location,website)",
        )
        .eq("organization_id", organization.id)
        .is("deleted_at", null)
        .not("status", "in", "(Won,Lost,Suppressed)")
        .order("research_priority")
        .order("id")
        .limit(8)
        .abortSignal(signal),
      db
        .from("agent_jobs")
        .select("kind,status,created_at")
        .eq("organization_id", organization.id)
        .order("created_at", { ascending: false })
        .limit(8)
        .abortSignal(signal),
      activity
        ? db
            .from("audit_events")
            .select("entity_type,action,created_at")
            .eq("organization_id", organization.id)
            .in("entity_type", [
              "businesses",
              "leads",
              "lead_notes",
              "growth_reviews",
              "agent_jobs",
            ])
            .order("created_at", { ascending: false })
            .limit(10)
            .abortSignal(signal)
        : Promise.resolve({ data: [], error: null }),
    ]);
  if ([crm, sales, inventory, engine, leads, jobs, events].some((r) => r.error))
    throw Error(
      "Live workspace context is unavailable. No model call was made.",
    );
  const summary = z
    .object({
      total: z.number(),
      qualified: z.number(),
      follow_ups_due: z.number(),
      by_status: z.record(z.string(), z.number()),
    })
    .parse(crm.data);
  const value = z
    .object({
      meeting_value_cents: z.number(),
      meetings_without_estimate: z.number(),
    })
    .parse(sales.data);
  const inv = inventorySchema.parse(inventory.data);
  const state = engineStateSchema.parse(engine.data);
  const company = await db
    .from("workspace_blueprints")
    .select("preset,industry,goals,team_size")
    .eq("organization_id", organization.id)
    .maybeSingle();
  if (company.error)
    throw Error(
      "Company setup context is unavailable. No model call was made.",
    );
  return {
    company_setup: company.data,
    organization: organization.name,
    observed_at: new Date().toISOString(),
    metrics: {
      active_leads: summary.total,
      qualified: summary.qualified,
      follow_ups_due: summary.follow_ups_due,
      by_status: summary.by_status,
      public_emails: inv.with_public_email,
      meeting_value_cents: value.meeting_value_cents,
      meetings_without_estimate: value.meetings_without_estimate,
    },
    agents: {
      paused: state.paused,
      campaign_until: state.settings?.campaign_until ?? null,
    },
    prospects: leads.data ?? [],
    recent_jobs: jobs.data ?? [],
    recent_crm_activity: events.data ?? [],
  };
}
export type ChatContext = Awaited<ReturnType<typeof liveChatContext>>;
