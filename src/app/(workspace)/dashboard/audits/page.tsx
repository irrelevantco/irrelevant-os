import Link from "next/link";
import { insightSummary, insightList } from "@/lib/business-audits/data";
import { DatabaseUpdate } from "@/components/database-update";
import { PageHeading } from "@/components/page-heading";
import { Card } from "@/components/ui/card";
export const metadata = { title: "Business audits" };
export default async function Audits({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const summary = await insightSummary();
  if (!summary)
    return (
      <p>Business audits are currently limited to this workspace owner.</p>
    );
  if ("missing" in summary) return <DatabaseUpdate />;
  const page = Math.max(
    1,
    Math.min(100000, Math.floor(Number((await searchParams).page) || 1)),
  );
  const list = await insightList("audit", page);
  return (
    <>
      <PageHeading
        chapters={[
          {
            label: "Audits",
            detail: "Select a business to assess",
            action: "Browse businesses",
            href: "#page-tools",
          },
          {
            label: "Research",
            detail: "Gather supporting evidence",
            action: "Open Research",
            href: "/dashboard/research",
          },
        ]}
        eyebrow="iRRELEVANT Growth / Business audits"
        title="Find the work that matters."
        description="Five-category assessments grounded in public evidence and owner interviews. Human approval comes before client report export."
        action={
          <Link
            className="text-sm text-primary underline"
            href="/dashboard/leads"
          >
            Choose a business in CRM
          </Link>
        }
      />
      <Card className="divide-y divide-border">
        {!list.rows.length && (
          <p className="p-6 text-sm text-muted-foreground">
            No business audits yet. Open a lead and choose Business audit to
            begin.
          </p>
        )}
        {list.rows.map((row) => (
          <Link
            key={row.id}
            href={`/dashboard/audits/${row.id}`}
            className="flex flex-wrap items-center justify-between gap-3 p-5 hover:bg-secondary"
          >
            <span className="font-medium">{row.lead.business.name}</span>
            <span className="text-xs text-muted-foreground">
              Revision {row.revision} ·{" "}
              {"approved_at" in row && row.approved_at
                ? "Approved"
                : "Draft — approval required"}
            </span>
          </Link>
        ))}
      </Card>
      <div className="mt-5 flex justify-between text-sm">
        <span>
          {list.count} audits · Page {page}
        </span>
        <div className="flex gap-4">
          {page > 1 && <Link href={`?page=${page - 1}`}>Previous</Link>}
          {page * 25 < list.count && (
            <Link href={`?page=${page + 1}`}>Next</Link>
          )}
        </div>
      </div>
    </>
  );
}
