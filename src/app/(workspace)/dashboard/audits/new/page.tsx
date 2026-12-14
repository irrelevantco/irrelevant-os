import { z } from "zod";
import { notFound } from "next/navigation";
import { researchLead } from "@/lib/research-data";
import { insightSummary } from "@/lib/business-audits/data";
import { CreateAudit } from "@/components/business-audits/forms";
import { PageHeading } from "@/components/page-heading";
import { DatabaseUpdate } from "@/components/database-update";
export default async function NewAudit({
  searchParams,
}: {
  searchParams: Promise<{ lead?: string }>;
}) {
  const summary = await insightSummary();
  if (!summary) notFound();
  if ("missing" in summary) return <DatabaseUpdate />;
  const id = (await searchParams).lead;
  if (!z.uuid().safeParse(id).success) notFound();
  const lead = await researchLead(id!);
  return (
    <>
      <PageHeading
        chapters={[
          {
            label: "Assessment",
            detail: "Document the business as it is",
            action: "Start assessment",
            href: "#page-tools",
          },
          {
            label: "Audits",
            detail: "Review your audit list",
            action: "Open Audits",
            href: "/dashboard/audits",
          },
        ]}
        eyebrow="Independent Business Audit"
        title={lead.business.name}
        description="Assess revenue, expenses, workforce, operations, and ownership. Starting an audit makes no claims about this business."
      />
      <CreateAudit leadId={lead.id} />
    </>
  );
}
