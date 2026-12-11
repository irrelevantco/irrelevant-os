import "server-only";
import { requireContext } from "./context";
import { getSummary } from "./data";
import { spotlightStages, spotlightTasks } from "./spotlight";
export async function spotlightSnapshot(
  summary: Awaited<ReturnType<typeof getSummary>>,
) {
  const { db, organization, role } = await requireContext();
  const [qualified, next, projects] = await Promise.all([
    db
      .from("leads")
      .select("id,status,business:businesses!inner(name)")
      .eq("organization_id", organization.id)
      .is("deleted_at", null)
      .eq("status", "Qualified")
      .order("research_priority", { ascending: true, nullsFirst: false })
      .order("id")
      .limit(5),
    db
      .from("leads")
      .select("id,status,next_follow_up,business:businesses!inner(name)")
      .eq("organization_id", organization.id)
      .is("deleted_at", null)
      .not("status", "in", "(Won,Lost,Suppressed)")
      .not("next_follow_up", "is", null)
      .order("next_follow_up")
      .order("id")
      .limit(1),
    role === "owner"
      ? db
          .from("studio_projects")
          .select("id", { head: true, count: "exact" })
          .eq("organization_id", organization.id)
      : Promise.resolve({ count: null, error: null }),
  ]);
  if (qualified.error || next.error || projects.error)
    throw Error(
      "Could not load the current Spotlight queue. No example counts are substituted.",
    );
  return {
    stages: spotlightStages(summary.by_status),
    tasks: spotlightTasks(summary.by_status, projects.count),
    qualifiedCount: summary.by_status.Qualified ?? 0,
    qualified: qualified.data ?? [],
    next: next.data?.[0] ?? null,
  };
}
export type SpotlightSnapshot = Awaited<ReturnType<typeof spotlightSnapshot>>;
