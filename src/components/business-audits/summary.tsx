import Link from "next/link";
import { insightSummary } from "@/lib/business-audits/data";
import { Card } from "@/components/ui/card";
export async function BusinessInsightSummary() {
  const summary = await insightSummary();
  if (!summary) return null;
  return (
    <Card className="mb-7 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow text-muted-foreground">
            Independent business intelligence
          </p>
          <h2 className="mt-2 font-semibold">
            Audit needs. Validate demand. Prioritize work.
          </h2>
        </div>
        <div className="flex gap-4 text-sm text-primary">
          <Link href="/dashboard/audits" className="underline">
            Business audits
          </Link>
          <Link href="/dashboard/demand" className="underline">
            Market demand
          </Link>
        </div>
      </div>
      {"missing" in summary ? (
        <p className="mt-4 text-sm text-muted-foreground">
          Apply the business-insights database update to start structured
          audits.
        </p>
      ) : (
        <dl className="mt-5 grid grid-cols-2 gap-5 sm:grid-cols-4">
          {[
            ["Business audits", summary.audits],
            ["Reports approved", summary.approved],
            ["Reported problems", summary.pain_points],
            ["Businesses in demand sample", summary.authorized_businesses],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-2 text-2xl tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  );
}
