import "server-only";
import type { WorkspaceContext } from "./context";
/** Bound model-visible tool results without truncating or inventing source URLs. */
export function boundedToolResult(value: unknown) {
  return Buffer.byteLength(JSON.stringify(value), "utf8") <= 4096
    ? value
    : {
        truncated: true,
        message:
          "This result exceeds the bounded chat context. Open the existing CRM or Growth Review screen for the full records and sources.",
      };
}
export async function readGrowthReview(
  c: WorkspaceContext,
  leadId: string,
  signal: AbortSignal = AbortSignal.timeout(5000),
) {
  const lead = await c.db
    .from("leads")
    .select("id")
    .eq("organization_id", c.organization.id)
    .eq("id", leadId)
    .is("deleted_at", null)
    .not("status", "in", "(Won,Lost,Suppressed)")
    .abortSignal(signal)
    .maybeSingle();
  if (lead.error || !lead.data) throw Error("Active prospect unavailable");
  const review = await c.db
    .from("growth_reviews")
    .select("id,revision,suggested_offer,approved_at,updated_at")
    .eq("organization_id", c.organization.id)
    .eq("lead_id", leadId)
    .abortSignal(signal)
    .maybeSingle();
  if (review.error) throw Error("Review unavailable");
  if (!review.data)
    return {
      lead_id: leadId,
      review: null,
      message: "No Growth Review is recorded.",
    };
  const points = await c.db
    .from("growth_review_points")
    .select(
      "pillar,observation,recommendation,source_url,verification_status,confidence,last_researched_date",
    )
    .eq("organization_id", c.organization.id)
    .eq("review_id", review.data.id)
    .limit(3)
    .abortSignal(signal);
  if (points.error) throw Error("Review pillars unavailable");
  return boundedToolResult({
    lead_id: leadId,
    review: review.data,
    points: points.data,
    qualification:
      "Verification and approval are human attestations. Unverified text remains a hypothesis. Report and sending permissions are separate.",
  });
}
