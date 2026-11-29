import { describe, expect, it } from "vitest";
import {
  auditDocumentSchema,
  auditScore,
  clientDocument,
  emptyAudit,
  formMoney,
  painDocumentSchema,
} from "../../src/lib/business-audits/contracts";
describe("independent business audit evidence and economic estimates", () => {
  it("keeps unknown health and budgets unknown", () => {
    const d = emptyAudit();
    expect(auditDocumentSchema.parse(d)).toEqual(d);
    expect(auditScore(d)).toEqual({ assessed: 0, total: 5, score: null });
    expect(d.monthly_fee_cents).toBeNull();
  });
  it("rejects duplicate categories and forged verification", () => {
    const d = emptyAudit();
    d.sections[0].verification = "verified";
    expect(auditDocumentSchema.safeParse(d).success).toBe(false);
    d.sections[0].verification = "unverified";
    d.sections[1].category = "Revenue";
    expect(auditDocumentSchema.safeParse(d).success).toBe(false);
  });
  it("requires sources or interview citations before verification and never scores partial coverage", () => {
    const d = emptyAudit();
    Object.assign(d.sections[0], {
      verification: "verified",
      source_type: "owner_interview",
      evidence_note: "Owner interview documented for this finding.",
      observation: "Owner described the existing inquiry process.",
      researched_on: "2026-11-27",
      confidence: "high",
      rating: 2,
    });
    expect(auditDocumentSchema.safeParse(d).success).toBe(true);
    expect(auditScore(d).score).toBeNull();
    d.sections[0].evidence_note = "";
    expect(auditDocumentSchema.safeParse(d).success).toBe(false);
  });
  it("computes a complete operator rubric from verified ratings only", () => {
    const d = emptyAudit();
    for (const s of d.sections)
      Object.assign(s, {
        verification: "verified",
        source_url: "https://example.test/contact",
        observation: "Source-backed observation.",
        researched_on: "2026-11-27",
        confidence: "medium",
        rating: 3,
      });
    expect(auditScore(auditDocumentSchema.parse(d)).score).toBe(75);
    d.sections[0].verification = "rejected";
    expect(auditScore(d).score).toBeNull();
  });
  it("rejects malformed URLs, invalid dates and ungrounded economic ranges", () => {
    const d = emptyAudit();
    d.sections[0].source_url = "javascript:alert(1)";
    expect(auditDocumentSchema.safeParse(d).success).toBe(false);
    d.sections[0].source_url = null;
    d.sections[0].researched_on = "2026-02-31";
    expect(auditDocumentSchema.safeParse(d).success).toBe(false);
    d.sections[0].researched_on = "";
    Object.assign(d.sections[0], {
      impact_kind: "potential_savings",
      impact_low_cents: 10000,
      impact_high_cents: 5000,
      assumptions: "A bounded estimate using owner-reported inputs.",
    });
    expect(auditDocumentSchema.safeParse(d).success).toBe(false);
    d.sections[0].impact_high_cents = 20000;
    d.sections[0].assumptions = "";
    expect(auditDocumentSchema.safeParse(d).success).toBe(false);
  });
  it("strips private interview notes from client document data", () => {
    const d = emptyAudit();
    d.interview_notes = "INTERNAL_ONLY";
    expect(JSON.stringify(clientDocument(d))).not.toContain("INTERNAL_ONLY");
    expect(clientDocument(d)).not.toHaveProperty("interview_notes");
  });
  it("parses money without inventing zero or allowing fractional cents", () => {
    expect(formMoney(null)).toBeNull();
    expect(formMoney("0")).toBe(0);
    expect(formMoney("299.99")).toBe(29999);
    expect(() => formMoney("1.999")).toThrow();
    expect(() => formMoney("1e3")).toThrow();
  });
  it("requires reported problems and explicit, separate aggregation authorization", () => {
    const p = {
      problem: "Owner reports missed phone inquiries.",
      theme: "missed_inquiries",
      category: "Revenue",
      region: "NW PA",
      business_size: "Unknown",
      frequency: "weekly",
      current_solution: "Voicemail",
      monthly_spend_cents: null,
      willingness_to_pay_cents: null,
      impact_low_cents: null,
      impact_high_cents: null,
      assumptions: "",
      requested_features: "Follow-up reminders",
      sales_outcome: "follow_up",
      implementation_outcome: "not_started",
      reported_on: "2026-11-27",
      evidence_note: "Recorded owner interview; no assumptions about a budget.",
      reported_by_business: true,
      aggregate_authorized: false,
    };
    expect(painDocumentSchema.safeParse(p).success).toBe(true);
    expect(
      painDocumentSchema.safeParse({ ...p, reported_by_business: false })
        .success,
    ).toBe(false);
    expect(
      painDocumentSchema.safeParse({ ...p, aggregate_authorized: undefined })
        .success,
    ).toBe(false);
  });
});
