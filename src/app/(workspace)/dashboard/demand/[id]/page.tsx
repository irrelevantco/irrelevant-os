import Link from "next/link";
import { businessPainPoint } from "@/lib/business-audits/data";
import { researchLead } from "@/lib/research-data";
import { PainEditor } from "@/components/business-audits/forms";
import { PageHeading } from "@/components/page-heading";
export default async function Pain({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const p = await businessPainPoint((await params).id);
  const lead = await researchLead(p.lead_id);
  const saved = (await searchParams).saved;
  return (
    <>
      <PageHeading
        chapters={[
          {
            label: "Interview",
            detail: "Update your interview notes",
            action: "View interview",
            href: "#page-tools",
          },
          {
            label: "Demand",
            detail: "Review reported needs",
            action: "Open Demand",
            href: "/dashboard/demand",
          },
        ]}
        eyebrow={`Market validation / Revision ${p.revision}`}
        title={lead.business.name}
        description="Correct interview details and track sales and implementation outcomes. Changes remain in the audit history."
      />
      <div className="mb-5 flex gap-4 text-sm text-primary">
        <Link href={`/dashboard/leads/${lead.id}`} className="underline">
          CRM record
        </Link>
        <Link href="/dashboard/demand" className="underline">
          Market demand summary
        </Link>
        {p.audit_id && (
          <Link href={`/dashboard/audits/${p.audit_id}`} className="underline">
            Linked business audit
          </Link>
        )}
      </div>
      {saved && (
        <p role="status" className="mb-5 text-primary">
          Reported problem saved.
        </p>
      )}
      <div className="max-w-3xl">
        <PainEditor
          id={p.id}
          leadId={p.lead_id}
          auditId={p.audit_id}
          revision={p.revision}
          document={p.document}
        />
      </div>
    </>
  );
}
