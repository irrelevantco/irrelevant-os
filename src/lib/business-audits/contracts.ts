import { z } from "zod";
import { urlSchema } from "../domain";
export const AUDIT_CATEGORIES = [
  "Revenue",
  "Expenses",
  "Workforce",
  "Operations",
  "Ownership and Infrastructure",
] as const;
export const PAIN_THEMES = [
  "missed_inquiries",
  "digital_presence",
  "manual_admin",
  "scheduling",
  "recruitment",
  "software_costs",
  "ownership_access",
  "other",
] as const;
export const priorities = ["high", "medium", "low"] as const;
const text = (max: number) => z.string().trim().max(max);
const money = z.number().int().min(0).max(100_000_000).nullable();
export const evidenceSchema = z.object({
  source_type: z.enum(["public_source", "owner_interview"]),
  source_url: urlSchema.nullable(),
  evidence_note: text(2000),
  researched_on: z.union([z.literal(""), z.iso.date()]),
  verification: z.enum(["unverified", "verified", "rejected"]),
  confidence: z.enum(["unknown", "low", "medium", "high"]),
});
export const sectionSchema = evidenceSchema
  .extend({
    category: z.enum(AUDIT_CATEGORIES),
    observation: text(3000),
    recommendation: text(3000),
    rating: z.number().int().min(0).max(4).nullable(),
    priority: z.enum(priorities),
    difficulty: z.enum(["simple", "moderate", "complex"]),
    service: text(500),
    impact_kind: z.enum([
      "not_estimated",
      "potential_revenue",
      "potential_savings",
    ]),
    impact_low_cents: money,
    impact_high_cents: money,
    assumptions: text(2000),
  })
  .strict()
  .superRefine((s, ctx) => {
    if (
      s.verification === "verified" &&
      (!s.observation ||
        !s.researched_on ||
        s.confidence === "unknown" ||
        (s.source_type === "public_source"
          ? !s.source_url
          : s.evidence_note.length < 10))
    )
      ctx.addIssue({
        code: "custom",
        message:
          "Verified findings need an observation, date, confidence and a public URL or owner-interview citation.",
      });
    if (
      (s.impact_low_cents !== null ||
        s.impact_high_cents !== null ||
        s.impact_kind !== "not_estimated") &&
      (s.impact_low_cents === null ||
        s.impact_high_cents === null ||
        s.impact_high_cents < s.impact_low_cents ||
        s.assumptions.length < 10 ||
        s.impact_kind === "not_estimated")
    )
      ctx.addIssue({
        code: "custom",
        message:
          "Economic estimates need a valid monthly range, type and transparent assumptions.",
      });
  });
export const auditDocumentSchema = z
  .object({
    summary: text(4000),
    interview_notes: text(6000),
    recommended_package: text(500),
    setup_fee_cents: money,
    monthly_fee_cents: money,
    pricing_notes: text(2000),
    sections: z
      .array(sectionSchema)
      .length(5)
      .refine(
        (s) => new Set(s.map((p) => p.category)).size === 5,
        "Assess every category once.",
      ),
  })
  .strict();
export type AuditDocument = z.infer<typeof auditDocumentSchema>;
export type AuditSection = AuditDocument["sections"][number];
export function emptyAudit(): AuditDocument {
  return {
    summary: "",
    interview_notes: "",
    recommended_package: "",
    setup_fee_cents: null,
    monthly_fee_cents: null,
    pricing_notes: "",
    sections: AUDIT_CATEGORIES.map((category) => ({
      category,
      observation: "",
      recommendation: "",
      source_type: "public_source",
      source_url: null,
      evidence_note: "",
      researched_on: "",
      verification: "unverified",
      confidence: "unknown",
      rating: null,
      priority: "medium",
      difficulty: "moderate",
      service: "",
      impact_kind: "not_estimated",
      impact_low_cents: null,
      impact_high_cents: null,
      assumptions: "",
    })),
  };
}
export function auditScore(document: AuditDocument) {
  const assessed = document.sections.filter(
    (s) => s.verification === "verified" && s.rating !== null,
  );
  return {
    assessed: assessed.length,
    total: 5,
    score:
      assessed.length === 5
        ? Math.round(
            (assessed.reduce((sum, s) => sum + s.rating!, 0) / 20) * 100,
          )
        : null,
  };
}
export function clientDocument(document: AuditDocument) {
  const { interview_notes: _internal, ...report } = document;
  void _internal;
  return report;
}
export const painDocumentSchema = z
  .object({
    problem: text(3000).min(10),
    theme: z.enum(PAIN_THEMES),
    category: z.enum(AUDIT_CATEGORIES),
    region: text(160).min(2),
    business_size: text(100),
    frequency: z.enum(["unknown", "daily", "weekly", "monthly", "occasional"]),
    current_solution: text(2000),
    monthly_spend_cents: money,
    willingness_to_pay_cents: money,
    impact_low_cents: money,
    impact_high_cents: money,
    assumptions: text(2000),
    requested_features: text(2000),
    sales_outcome: z.enum([
      "not_discussed",
      "follow_up",
      "proposal_requested",
      "won",
      "lost",
    ]),
    implementation_outcome: z.enum([
      "not_started",
      "in_progress",
      "implemented",
      "deferred",
    ]),
    reported_on: z.iso.date(),
    evidence_note: text(2000).min(10),
    reported_by_business: z.literal(true),
    aggregate_authorized: z.boolean(),
  })
  .strict()
  .superRefine((p, ctx) => {
    if (
      (p.impact_low_cents !== null || p.impact_high_cents !== null) &&
      (p.impact_low_cents === null ||
        p.impact_high_cents === null ||
        p.impact_high_cents < p.impact_low_cents ||
        p.assumptions.length < 10)
    )
      ctx.addIssue({
        code: "custom",
        message:
          "Impact estimates need a complete monthly range and assumptions.",
      });
  });
export type PainDocument = z.infer<typeof painDocumentSchema>;
export function dollars(cents: number | null) {
  return cents === null
    ? "Not provided"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 2,
      }).format(cents / 100);
}
export function formMoney(value: FormDataEntryValue | null) {
  const s = String(value ?? "").trim();
  if (!s) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(s))
    throw Error("Enter dollar amounts with no more than two decimal places.");
  return Math.round(Number(s) * 100);
}
