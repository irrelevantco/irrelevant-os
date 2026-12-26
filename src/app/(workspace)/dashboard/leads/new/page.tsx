import { WorkflowRail } from "@/components/workflow-rail";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { ProspectForm } from "@/components/forms";
import { Card } from "@/components/ui/card";
export const metadata = { title: "Add business" };
export default function NewLead() {
  return (
    <div>
      <PageHeading
        eyebrow="A new connection / 01"
        title="Add business"
        description="Record public business information and its source. Every new lead starts as Discovered."
      />
      <Link
        href="/dashboard/leads"
        className="mb-3 inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-primary"
      >
        <ArrowLeft className="size-3.5" />
        All leads
      </Link>
      <Card className="mx-auto max-w-3xl p-5 sm:p-7">
        <ProspectForm />
      </Card>
      <WorkflowRail />
    </div>
  );
}
