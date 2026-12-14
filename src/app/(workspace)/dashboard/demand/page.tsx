import Link from "next/link";
import { insightSummary, insightList } from "@/lib/business-audits/data";
import { PageHeading } from "@/components/page-heading";
import { DatabaseUpdate } from "@/components/database-update";
import { Card } from "@/components/ui/card";
export const metadata = { title: "Market demand" };
export default async function Demand({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const summary = await insightSummary();
  if (!summary)
    return (
      <p>
        Reported business problems are currently limited to this workspace’s
        owner.
      </p>
    );
  if ("missing" in summary) return <DatabaseUpdate />;
  const page = Math.max(
    1,
    Math.min(100000, Math.floor(Number((await searchParams).page) || 1)),
  );
  const list = await insightList("pain", page);
  return (
    <>
      <PageHeading
        chapters={[
          {
            label: "Demand",
            detail: "Review reported business needs",
            action: "View demand",
            href: "#page-tools",
          },
          {
            label: "Audits",
            detail: "Explore business assessments",
            action: "Open Audits",
            href: "/dashboard/audits",
          },
        ]}
        eyebrow="iRRELEVANT Intelligence / Market validation"
        title="Build from reported need."
        description="Structured, business-reported problems linked to CRM records. Unknown budgets stay unknown; research hypotheses are not customer demand."
        action={
          <Link
            href="/dashboard/leads"
            className="text-primary text-sm underline"
          >
            Choose a business in CRM
          </Link>
        }
      />
      <Card className="mb-7 p-5">
        <h2 className="font-semibold">
          Recurring problems · authorized internal sample
        </h2>
        <p className="my-3 text-sm text-muted-foreground">
          {summary.authorized_businesses} distinct businesses authorized
          inclusion. Counts are limited to this organization and these recorded
          interactions; they are not a representative market survey. Repeated
          reports from one business count once per group.
        </p>
        {!summary.demand.length ? (
          <p className="text-sm text-muted-foreground">
            No authorized demand records yet. Record owner interviews and obtain
            permission before including a business in these counts.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  {[
                    "Problem theme",
                    "Category",
                    "Industry",
                    "Region",
                    "Businesses",
                    "Reports",
                  ].map((h) => (
                    <th className="p-3" key={h}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {summary.demand.map((d, i) => (
                  <tr className="border-t border-border" key={i}>
                    <td className="p-3">{d.theme.replaceAll("_", " ")}</td>
                    <td className="p-3">{d.category}</td>
                    <td className="p-3">{d.industry}</td>
                    <td className="p-3">{d.region}</td>
                    <td className="p-3 tabular-nums">{d.businesses}</td>
                    <td className="p-3 tabular-nums">{d.reports}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <h2 className="mb-3 font-semibold">Business interaction records</h2>
      <Card className="divide-y divide-border">
        {!list.rows.length && (
          <p className="p-5 text-sm text-muted-foreground">
            No reported problems yet. Open a CRM lead or audit to record one.
          </p>
        )}
        {list.rows.map((r) => (
          <Link
            className="flex flex-wrap justify-between gap-3 p-5 hover:bg-secondary"
            href={`/dashboard/demand/${r.id}`}
            key={r.id}
          >
            <span>{r.lead.business.name}</span>
            <span className="text-xs text-muted-foreground">
              Revision {r.revision} · Edit reported problem
            </span>
          </Link>
        ))}
      </Card>
      <div className="mt-5 flex justify-between text-sm">
        <span>
          {list.count} records · Page {page}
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
