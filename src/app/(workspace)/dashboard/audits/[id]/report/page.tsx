import { Recap } from "@/components/workspace/recap";
import { notFound } from "next/navigation";
import Image from "next/image";
import { z } from "zod";
import { businessAudit } from "@/lib/business-audits/data";
import {
  auditDocumentSchema,
  auditScore,
  dollars,
} from "@/lib/business-audits/contracts";
import { researchLead } from "@/lib/research-data";
import { ReportControls } from "@/components/business-audits/report-controls";
export default async function Report({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const audit = await businessAudit((await params).id);
  await researchLead(audit.lead_id);
  if (audit.approved_revision !== audit.revision || !audit.approved_snapshot)
    notFound();
  const snapshot = z
    .object({
      business: z.object({
        name: z.string(),
        industry: z.string(),
        location: z.string(),
        website: z.string().nullable(),
      }),
      document: auditDocumentSchema.omit({ interview_notes: true }),
      revision: z.number(),
      approved_at: z.string(),
    })
    .parse(audit.approved_snapshot);
  const d = { ...snapshot.document, interview_notes: "" };
  const score = auditScore(d);
  const verified = d.sections.filter((s) => s.verification === "verified");
  const roadmap = verified
    .filter((s) => s.recommendation)
    .toSorted(
      (a, b) =>
        ["high", "medium", "low"].indexOf(a.priority) -
        ["high", "medium", "low"].indexOf(b.priority),
    );
  return (
    <>
      <Recap
        chapters={[
          {
            label: "Summary",
            detail: "Review your audit findings",
            href: "#report",
            action: "Read report",
          },
          {
            label: "Roadmap",
            detail: "Review priorities",
            href: "#roadmap",
            action: "View priorities",
          },
          {
            label: "Pricing",
            detail: "Review the proposed scope",
            href: "#pricing",
            action: "View scope",
          },
        ]}
      />
      <ReportControls />
      <article
        id="report"
        className="business-audit-report mx-auto max-w-4xl rounded-xl border border-border bg-white p-6 text-[#171816] sm:p-10"
      >
        <header className="mb-8 border-b border-[#d7d7d0] pb-6">
          <div className="flex items-center gap-3">
            <Image
              src="/brand-ir.svg"
              width={42}
              height={42}
              unoptimized
              alt=""
            />
            <p className="font-bold">
              iRRELEVANT CO.{" "}
              <span className="font-normal">/ Build your position.</span>
            </p>
          </div>
          <p className="mt-6 text-xs uppercase tracking-widest">
            Independent Business Audit
          </p>
          <h1 className="mt-2 text-3xl font-bold">{snapshot.business.name}</h1>
          <p className="mt-2 text-sm">
            {snapshot.business.industry} · {snapshot.business.location}
          </p>
          <p className="mt-3 text-xs">
            Approved revision {snapshot.revision} ·{" "}
            {new Date(snapshot.approved_at).toLocaleDateString("en-US", {
              timeZone: "America/New_York",
            })}
          </p>
        </header>
        <section className="mb-8">
          <h2 className="text-lg font-semibold">Executive summary</h2>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-7">
            {d.summary}
          </p>
          <p className="mt-4 text-sm">
            Business health score:{" "}
            <strong>
              {score.score === null
                ? "Not scored — incomplete verified coverage"
                : `${score.score}/100`}
            </strong>
            . Operator-assessed rubric; {score.assessed}/5 verified, rated
            categories.
          </p>
        </section>
        {d.sections.map((s) => (
          <section
            key={s.category}
            className="audit-report-section mb-7 border-t border-[#d7d7d0] pt-5"
          >
            <h2 className="text-lg font-semibold">{s.category}</h2>
            {s.verification !== "verified" ? (
              <p className="mt-3 text-sm">
                Not yet verified. Additional research or an owner interview is
                needed.
              </p>
            ) : (
              <div className="mt-3 space-y-3 text-sm leading-7">
                <p className="whitespace-pre-wrap">
                  <strong>Finding: </strong>
                  {s.observation}
                </p>
                <p className="whitespace-pre-wrap">
                  <strong>Recommendation: </strong>
                  {s.recommendation ||
                    "Scope further research before choosing a solution."}
                </p>
                <p>
                  <strong>Evidence: </strong>
                  {s.source_type === "owner_interview"
                    ? "Owner interview"
                    : "Public source"}{" "}
                  · {s.researched_on} · {s.confidence} confidence
                </p>
                {s.source_url && (
                  <p className="break-all">
                    Source:{" "}
                    <a
                      className="underline"
                      href={s.source_url}
                      rel="noreferrer"
                    >
                      {s.source_url}
                    </a>
                  </p>
                )}
                {s.evidence_note && (
                  <p className="whitespace-pre-wrap">
                    Citation: {s.evidence_note}
                  </p>
                )}
                {s.impact_low_cents !== null && (
                  <div className="rounded-lg bg-[#f3f5ea] p-4">
                    <p>
                      <strong>
                        Estimated {s.impact_kind.replaceAll("_", " ")}:{" "}
                      </strong>
                      {dollars(s.impact_low_cents)}–
                      {dollars(s.impact_high_cents)} per month.
                    </p>
                    <p className="whitespace-pre-wrap">
                      Assumptions: {s.assumptions}
                    </p>
                    <p>
                      Unverified economic estimate, not a guarantee. Overlapping
                      estimates must not be summed.
                    </p>
                  </div>
                )}
              </div>
            )}
          </section>
        ))}
        <section id="roadmap" className="mb-7 border-t border-[#d7d7d0] pt-5">
          <h2 className="text-lg font-semibold">
            Prioritized implementation roadmap
          </h2>
          {roadmap.length ? (
            <ol className="mt-3 list-decimal space-y-3 pl-5 text-sm leading-7">
              {roadmap.map((s) => (
                <li key={s.category}>
                  <strong>
                    {s.category} · {s.priority} priority · {s.difficulty}{" "}
                    implementation
                  </strong>
                  <p>{s.recommendation}</p>
                  {s.service && <p>Suggested service: {s.service}</p>}
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-3 text-sm">
              Agree a scope after further research.
            </p>
          )}
        </section>
        <section
          id="pricing"
          className="border-t border-[#d7d7d0] pt-5 text-sm leading-7"
        >
          <h2 className="text-lg font-semibold">
            Suggested scope and service pricing
          </h2>
          <p>{d.recommended_package || "Custom scope to be agreed."}</p>
          <p>
            Proposed one-time fee: {dollars(d.setup_fee_cents)} · Proposed
            monthly service fee: {dollars(d.monthly_fee_cents)}
          </p>
          <p className="whitespace-pre-wrap">{d.pricing_notes}</p>
          <p>
            For discussion only. A signed scope and payment agreement are
            separate. No revenue, savings or budget is guaranteed.
          </p>
        </section>
      </article>
    </>
  );
}
