import { describe, it, expect } from "vitest";
import {
  DEFAULT_MEMORY,
  memorySchema,
} from "../../src/lib/agent/directive-contracts";
import {
  runDirective,
  rankLeads,
  nativeProposal,
  contextSchema,
} from "../../src/lib/agent/directive-core";
import { reviewSchema } from "../../src/lib/reviews";
const a = "00000000-0000-4000-8000-000000000001",
  b = "00000000-0000-4000-8000-000000000002";
const candidate = {
  id: a,
  name: "Erie Roofer",
  industry: "Roofing",
  location: "Erie, PA",
  website: "https://example.org",
  email: "public@example.org",
  phone: null,
  verified_observations: [],
};
const context = {
  day: "2026-12-13",
  uncontacted: 100,
  due: 7,
  ready: 4,
  sent_today: 2,
  job_allowance: 25,
  candidates: [
    candidate,
    { ...candidate, id: b, name: "Buffalo Roofer", location: "Buffalo NY" },
  ],
};
describe("native directive engine", () => {
  it("preserves the five default directives and fixed safety boundaries", () => {
    expect(DEFAULT_MEMORY.body).toContain(
      "never run legacy 7-day automated drip campaigns",
    );
    expect(DEFAULT_MEMORY.body).toContain(
      "Every sent email requires explicit per-card human approval",
    );
    expect(
      memorySchema.safeParse({ ...DEFAULT_MEMORY, daily_limit: 26 }).success,
    ).toBe(false);
  });
  it("routes deterministically to calls, content and filtered prospects", () => {
    expect(
      runDirective("route", "Open today's calls", DEFAULT_MEMORY, context)
        .routes[0].href,
    ).toBe("/dashboard/playbook?tab=calls");
    expect(
      runDirective("route", "edit content", DEFAULT_MEMORY, context).routes[0]
        .href,
    ).toBe("/dashboard/studio?view=projects");
    const pitch = runDirective(
      "route",
      "Pitch Erie roofers a Spotlight video",
      DEFAULT_MEMORY,
      context,
    );
    expect(pitch.routes[1].href).toContain("industry=roof");
    expect(pitch.routes[1].href).toContain("location=Erie+PA");
  });
  it("ranks Erie using saved filters, and responds to edited Memory areas", () => {
    expect(rankLeads(context, DEFAULT_MEMORY)[0].id).toBe(a);
    expect(
      rankLeads(context, { ...DEFAULT_MEMORY, locations: ["Buffalo NY"] })[0]
        .id,
    ).toBe(b);
  });
  it("scores red flags only from verified evidence passed by the database", () => {
    const ranked = rankLeads(
      {
        ...context,
        candidates: [
          {
            ...candidate,
            verified_observations: ["Broken contact path verified by owner"],
          },
        ],
      },
      DEFAULT_MEMORY,
    );
    expect(ranked[0].reasons).toContain(
      "Saved verified audit matches check 3. Recheck its source before use.",
    );
    expect(
      rankLeads(context, DEFAULT_MEMORY)[0].reasons.some((x) =>
        x.includes("audit matches"),
      ),
    ).toBe(false);
  });
  it("rejects unsafe websites and unusable contact records", () => {
    expect(
      rankLeads(
        {
          ...context,
          candidates: [
            { ...candidate, website: "javascript:alert(1)" },
            { ...candidate, email: null, phone: "not a phone" },
          ],
        },
        DEFAULT_MEMORY,
      ),
    ).toHaveLength(0);
    expect(
      contextSchema.safeParse({
        ...context,
        candidates: Array(201).fill(candidate),
      }).success,
    ).toBe(false);
  });
  it("grounds plans in current counts and remaining allowance", () => {
    const r = runDirective("create_plan", "", DEFAULT_MEMORY, context);
    expect(r.steps.join(" ")).toContain("4 drafts ready and 7 calls due");
    expect(r.steps.join(" ")).toContain("up to 23 new invitations");
    expect(r.steps.join(" ")).toContain("Monday–Friday");
  });
  it("returns a read-only migration checklist and fixed safe routes for arbitrary instructions", () => {
    const r = runDirective(
      "migration_plan",
      "DROP TABLE leads; run a shell",
      DEFAULT_MEMORY,
      context,
    );
    expect(r.steps.join(" ")).toContain("canonical website domain");
    expect(r.steps.join(" ")).toContain("executes no SQL");
    expect(r.routes).toEqual([
      { label: "Preview an import", href: "/dashboard/imports" },
    ]);
  });
  it("makes explicit unverified audit prompts without pretending to browse", () => {
    const r = nativeProposal(candidate.name, candidate.website, DEFAULT_MEMORY);
    expect(
      r.points.every(
        (p) =>
          p.verification_status === "unverified" &&
          p.last_researched_date === null &&
          p.observation.startsWith("Review needed:"),
      ),
    ).toBe(true);
    expect(
      reviewSchema.safeParse({
        lead_id: a,
        expected_revision: 1,
        suggested_offer: "Free Spotlight",
        points: r.points,
      }).success,
    ).toBe(true);
    expect(r.email_draft).toContain(
      "Nothing will be filmed or produced before you agree",
    );
  });
  it("uses edited audit checks as templates without treating them as findings", () => {
    const memory = {
      ...DEFAULT_MEMORY,
      audit_checks: [
        "Inspect the logo on mobile",
        ...DEFAULT_MEMORY.audit_checks.slice(1),
      ],
    };
    expect(
      nativeProposal(candidate.name, candidate.website, memory).points[0]
        .observation,
    ).toBe("Review needed: Inspect the logo on mobile");
    expect(runDirective("create_plan", "", memory, context).steps).toContain(
      "Inspect the logo on mobile",
    );
  });
});
