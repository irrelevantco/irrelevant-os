"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireContext } from "@/lib/context";
import type { ActionState } from "@/lib/domain";
import type { Json } from "@/lib/supabase/database.types";
import {
  AUDIT_CATEGORIES,
  auditDocumentSchema,
  emptyAudit,
  formMoney,
  painDocumentSchema,
} from "@/lib/business-audits/contracts";
const value = (form: FormData, name: string) => String(form.get(name) ?? "");
async function command(payload: Json) {
  const { db, role, organization } = await requireContext();
  if (role !== "owner")
    throw Error(
      "Only this workspace's owner can manage business audits and reported problems.",
    );
  const result = await db.rpc("business_audit_command", {
    org: organization.id,
    payload,
  });
  if (result.error) throw Error(result.error.message);
  return z.object({ id: z.uuid() }).passthrough().parse(result.data);
}
const failure = (error: unknown): ActionState => ({
  error:
    error instanceof z.ZodError
      ? error.issues[0]?.message
      : error instanceof Error
        ? error.message
        : "Could not save business research.",
});
function refresh() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/audits", "layout");
  revalidatePath("/dashboard/demand", "layout");
}
export async function createBusinessAudit(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  let id: string;
  try {
    const lead_id = z.uuid().parse(form.get("lead_id"));
    id = (
      await command({
        op: "create_audit",
        lead_id,
        document: emptyAudit() as unknown as Json,
      })
    ).id;
  } catch (error) {
    return failure(error);
  }
  refresh();
  redirect(`/dashboard/audits/${id}`);
}
export async function saveBusinessAudit(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  try {
    const document = auditDocumentSchema.parse({
      summary: value(form, "summary"),
      interview_notes: value(form, "interview_notes"),
      recommended_package: value(form, "recommended_package"),
      setup_fee_cents: formMoney(form.get("setup_fee")),
      monthly_fee_cents: formMoney(form.get("monthly_fee")),
      pricing_notes: value(form, "pricing_notes"),
      sections: AUDIT_CATEGORIES.map((category, i) => ({
        category,
        ...Object.fromEntries(
          [
            "observation",
            "recommendation",
            "source_type",
            "evidence_note",
            "researched_on",
            "verification",
            "confidence",
            "priority",
            "difficulty",
            "service",
            "impact_kind",
            "assumptions",
          ].map((k) => [k, value(form, `section_${i}_${k}`)]),
        ),
        source_url: value(form, `section_${i}_source_url`),
        rating:
          value(form, `section_${i}_rating`) === ""
            ? null
            : Number(form.get(`section_${i}_rating`)),
        impact_low_cents: formMoney(form.get(`section_${i}_impact_low`)),
        impact_high_cents: formMoney(form.get(`section_${i}_impact_high`)),
      })),
    });
    await command({
      op: "save_audit",
      id: z.uuid().parse(form.get("id")),
      expected_revision: z.coerce
        .number()
        .int()
        .positive()
        .parse(form.get("revision")),
      document: document as unknown as Json,
    });
    refresh();
    return {
      success:
        "Business audit saved. Report approval is required for this revision.",
    };
  } catch (error) {
    return failure(error);
  }
}
export async function approveBusinessAudit(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  try {
    await command({
      op: "approve_audit",
      id: z.uuid().parse(form.get("id")),
      expected_revision: z.coerce
        .number()
        .int()
        .positive()
        .parse(form.get("revision")),
      reviewed: z.literal("on").parse(form.get("reviewed")) === "on",
    });
    refresh();
    return {
      success: "Saved audit revision approved for client report export.",
    };
  } catch (error) {
    return failure(error);
  }
}
export async function saveBusinessPainPoint(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  let id: string;
  try {
    const document = painDocumentSchema.parse({
      ...Object.fromEntries(
        [
          "problem",
          "theme",
          "category",
          "region",
          "business_size",
          "frequency",
          "current_solution",
          "assumptions",
          "requested_features",
          "sales_outcome",
          "implementation_outcome",
          "reported_on",
          "evidence_note",
        ].map((k) => [k, value(form, k)]),
      ),
      monthly_spend_cents: formMoney(form.get("monthly_spend")),
      willingness_to_pay_cents: formMoney(form.get("willingness_to_pay")),
      impact_low_cents: formMoney(form.get("impact_low")),
      impact_high_cents: formMoney(form.get("impact_high")),
      reported_by_business: form.get("reported_by_business") === "on",
      aggregate_authorized: form.get("aggregate_authorized") === "on",
    });
    const currentId = value(form, "id");
    id = (
      await command({
        op: "save_pain_point",
        ...(currentId
          ? {
              id: z.uuid().parse(currentId),
              expected_revision: z.coerce
                .number()
                .int()
                .positive()
                .parse(form.get("revision")),
            }
          : {}),
        lead_id: z.uuid().parse(form.get("lead_id")),
        audit_id: value(form, "audit_id")
          ? z.uuid().parse(form.get("audit_id"))
          : null,
        document: document as unknown as Json,
      })
    ).id;
  } catch (error) {
    return failure(error);
  }
  refresh();
  redirect(`/dashboard/demand/${id}?saved=1`);
}
