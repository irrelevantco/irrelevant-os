import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { Card } from "@/components/ui/card";
const tasks = [
  [
    "Bring in prospects",
    "Preview and map a contact file before importing.",
    "/dashboard/imports",
  ],
  [
    "Research a business",
    "Record sources and approve an evidence-backed review.",
    "/dashboard/research",
  ],
  [
    "Prepare outreach",
    "Review drafts, sender identity and follow-up context.",
    "/dashboard/outreach",
  ],
  [
    "Move the opportunity",
    "Update pipeline stages and agreed next steps.",
    "/dashboard/pipeline",
  ],
  [
    "Plan calls and meetings",
    "Check appointments and follow-up dates.",
    "/dashboard/schedule",
  ],
];
export default function GrowPage() {
  return (
    <>
      <PageHeading
        eyebrow="Growth / Choose your next move"
        title="From a prospect to a conversation."
        description="Five clear steps. Existing approvals and sending limits apply."
      />
      <div className="grid gap-4 md:grid-cols-2">
        {tasks.map(([title, detail, href], i) => (
          <Link key={href} href={href}>
            <Card className="h-full p-6 transition-colors hover:border-primary/50">
              <p className="eyebrow text-primary">0{i + 1}</p>
              <h2 className="mt-3 text-xl font-semibold">{title} →</h2>
              <p className="mt-2 text-sm text-muted-foreground">{detail}</p>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}
