import { z } from "zod";
import { notFound } from "next/navigation";
import { researchLead } from "@/lib/research-data";
import { insightSummary } from "@/lib/business-audits/data";
import { PainEditor } from "@/components/business-audits/forms";
import { PageHeading } from "@/components/page-heading";
import { DatabaseUpdate } from "@/components/database-update";
export default async function NewPain({
  searchParams,
}: {
  searchParams: Promise<{ lead?: string; audit?: string }>;
}) {
  const summary = await insightSummary();
  if (!summary) notFound();
  if ("missing" in summary) return <DatabaseUpdate />;
  const query = await searchParams;
  if (!z.uuid().safeParse(query.lead).success) notFound();
  if (query.audit && !z.uuid().safeParse(query.audit).success) notFound();
  const lead = await researchLead(query.lead!);
  return (
    <>
      <PageHeading
        chapters={[
          {
            label: "Interview",
            detail: "Capture a reported need",
            action: "Enter details",
            href: "#page-tools",
          },
          {
            label: "Demand",
            detail: "Explore existing interviews",
            action: "Open Demand",
            href: "/dashboard/demand",
          },
        ]}
        eyebrow="Market validation / New interaction"
        title={lead.business.name}
        description="Record what the business actually reported. Inclusion in aggregated demand counts is optional and requires its authorization."
      />
      <div className="max-w-3xl">
        <PainEditor
          leadId={lead.id}
          auditId={query.audit}
          document={{
            region: lead.business.location,
            reported_on: new Intl.DateTimeFormat("en-CA", {
              timeZone: "America/New_York",
            }).format(new Date()),
          }}
        />
      </div>
    </>
  );
}
