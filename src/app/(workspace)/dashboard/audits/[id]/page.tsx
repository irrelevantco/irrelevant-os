import Link from "next/link";
import { businessAudit } from "@/lib/business-audits/data";
import { auditScore } from "@/lib/business-audits/contracts";
import { researchLead } from "@/lib/research-data";
import { AuditEditor, AuditApproval } from "@/components/business-audits/forms";
import { PageHeading } from "@/components/page-heading";
export default async function Audit({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const audit = await businessAudit((await params).id);
  const lead = await researchLead(audit.lead_id);
  const score = auditScore(audit.document);
  return (
    <>
      <PageHeading
        chapters={[
          {
            label: "Findings",
            detail: "Review your business assessment",
            action: "Review audit",
            href: "#page-tools",
          },
          {
            label: "Audits",
            detail: "Choose another business",
            action: "Open Audits",
            href: "/dashboard/audits",
          },
        ]}
        eyebrow={`Business audit / Saved revision ${audit.revision}`}
        title={lead.business.name}
        description="Editable research, client-reported pain points and transparent economic assumptions."
      />
      <div className="mb-6 flex flex-wrap gap-4 text-sm text-primary">
        <Link className="underline" href={`/dashboard/leads/${lead.id}`}>
          CRM record
        </Link>
        <Link className="underline" href={`/dashboard/research/${lead.id}`}>
          Three-point Growth Review
        </Link>
        <Link
          className="underline"
          href={`/dashboard/demand/new?lead=${lead.id}&audit=${audit.id}`}
        >
          Record a business-reported problem
        </Link>
        {audit.approved_revision === audit.revision && (
          <Link
            className="underline"
            href={`/dashboard/audits/${audit.id}/report`}
          >
            Open approved client report
          </Link>
        )}
      </div>
      <div className="mb-6 rounded-xl border border-border p-5">
        <p className="font-semibold">
          Business health score ·{" "}
          {score.score === null
            ? "Insufficient verified coverage"
            : `${score.score}/100`}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          {score.assessed}/5 categories have a verified finding and an operator
          rating. This research rubric is not a validated financial, credit or
          employee assessment.
        </p>
      </div>
      <div className="max-w-4xl space-y-7">
        <AuditEditor
          id={audit.id}
          revision={audit.revision}
          document={audit.document}
        />
        <AuditApproval id={audit.id} revision={audit.revision} />
      </div>
    </>
  );
}
