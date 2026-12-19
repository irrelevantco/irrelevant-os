import Link from "next/link";
import { z } from "zod";
import { requireContext } from "@/lib/context";
import { workspaceBlueprint } from "@/lib/workspace/data";
import { PageHeading } from "@/components/page-heading";
import { Card } from "@/components/ui/card";
import { DatabaseUpdate } from "@/components/database-update";
import { missingDatabaseMigration } from "@/lib/database-failure";
import { OperationsForm } from "@/components/workspace/operations-form";
export const metadata = { title: "Company operations" };
export default async function Operations({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; record?: string; page?: string }>;
}) {
  const params = await searchParams;
  const parsed = z
    .enum(["production", "applicants", "clients", "jobs"])
    .safeParse(params.kind ?? "production");
  const kind = parsed.success ? parsed.data : "production";
  const page = Math.min(
    100000,
    Math.max(1, Math.floor(Number(params.page) || 1)),
  );
  const { db, organization, role } = await requireContext();
  if (role !== "owner")
    return (
      <p>
        These private operational records are available to the workspace owner.
      </p>
    );
  const { blueprint } = await workspaceBlueprint();
  const table = {
    production: "production_orders",
    applicants: "staffing_applicants",
    clients: "staffing_clients",
    jobs: "service_jobs",
  } as const;
  const titles = {
    production: "Production orders",
    applicants: "Applicants",
    clients: "Staffing clients",
    jobs: "Service jobs",
  };
  const focused = z.uuid().safeParse(params.record);
  const query = db
    .from(table[kind])
    .select("*", { count: "exact" })
    .eq("organization_id", organization.id);
  if (focused.success) query.eq("id", focused.data);
  const r = await query
    .order("created_at", { ascending: false })
    .range((page - 1) * 25, page * 25 - 1);
  if (missingDatabaseMigration(r.error)) return <DatabaseUpdate />;
  if (r.error) throw Error("Could not load company records.");
  return (
    <>
      <PageHeading
        chapters={[
          {
            label: "Records",
            detail: "Manage company records",
            action: "Open records",
            href: "#page-tools",
          },
          {
            label: "Company",
            detail: "Plan people and shifts",
            action: "Open Company",
            href: "/dashboard/company",
          },
        ]}
        eyebrow="Company / Daily work"
        title={titles[kind]}
        description="Your company's operational records, separate from its sales pipeline."
      />
      <nav aria-label="Operations tools" className="mb-6 flex flex-wrap gap-2">
        {(blueprint?.preset === "staffing"
          ? ["applicants", "clients"]
          : blueprint?.preset === "service"
            ? ["jobs"]
            : ["production"]
        ).map((k) => (
          <Link
            key={k}
            aria-current={k === kind ? "page" : undefined}
            className="workflow-bubble"
            href={`/dashboard/operations?kind=${k}`}
          >
            {titles[k as typeof kind]}
          </Link>
        ))}
        <Link className="workflow-bubble" href="/dashboard/company">
          Employees & planned shifts
        </Link>
        {!blueprint?.navigation.generated && (
          <Link className="workflow-bubble" href="/dashboard/workspace#payroll">
            Payroll preparation
          </Link>
        )}
      </nav>
      {blueprint?.tips && (
        <Card className="mb-6 p-5">
          <h2 className="font-semibold">Start with one record</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            1. Add the work or person below. 2. Open its details to update the
            status. 3. Return to Overview to choose the next task.{" "}
            {kind === "production"
              ? "Dates and quantities are plans, not measured output or inventory."
              : kind === "applicants"
                ? "Record decisions made by your team; the agent does not rank or decide employment outcomes."
                : kind === "jobs"
                  ? "Use this for planned service work. It does not book a customer appointment or send a confirmation."
                  : "These clients are separate from CRM prospects."}
          </p>
        </Card>
      )}
      <Card className="p-6">
        <h2 className="mb-5 text-lg font-semibold">
          Add{" "}
          {kind === "production"
            ? "a production order"
            : kind === "applicants"
              ? "an applicant"
              : kind === "clients"
                ? "a client"
                : "a service job"}
        </h2>
        <OperationsForm key={`new-${kind}`} kind={kind} />
      </Card>
      <Card className="mt-6 p-6">
        <h2 className="mb-4 text-lg font-semibold">
          Saved records · {r.count ?? 0}
        </h2>
        {!r.data?.length ? (
          <p className="text-sm text-muted-foreground">
            No records on this page yet.
          </p>
        ) : (
          r.data.map((record) => (
            <details
              id={"record-" + record.id}
              open={focused.success}
              className="border-t border-border py-4"
              key={record.id}
            >
              <summary className="min-h-11 cursor-pointer">
                <span className="font-medium">{record.name}</span>
                <span className="ml-3 text-xs text-muted-foreground">
                  {record.status.replaceAll("_", " ")}
                  {"due_on" in record ? ` · ${record.due_on}` : ""}
                </span>
              </summary>
              <div className="pt-4">
                <OperationsForm kind={kind} record={record} />
              </div>
            </details>
          ))
        )}
        <nav aria-label="Record pages" className="mt-5 flex gap-3">
          {page > 1 && (
            <Link
              className="workflow-bubble"
              href={`/dashboard/operations?kind=${kind}&page=${page - 1}`}
            >
              Previous
            </Link>
          )}
          {(r.count ?? 0) > page * 25 && (
            <Link
              className="workflow-bubble"
              href={`/dashboard/operations?kind=${kind}&page=${page + 1}`}
            >
              Next
            </Link>
          )}
        </nav>
      </Card>
    </>
  );
}
