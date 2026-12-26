import { workspaceBlueprint } from "@/lib/workspace/data";
import Link from "next/link";
import { requireContext } from "@/lib/context";
import { Card } from "@/components/ui/card";
import { PageHeading } from "@/components/page-heading";
import { DatabaseUpdate } from "@/components/database-update";
import { missingDatabaseMigration } from "@/lib/database-failure";
import {
  EmployeeForm,
  ShiftForm,
  CancelShift,
} from "@/components/studio/company-forms";
export const metadata = { title: "Company operations" };
export default async function CompanyPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { blueprint } = await workspaceBlueprint();
  const q = (await searchParams).q?.trim().slice(0, 120) ?? "";
  const { db, organization, role } = await requireContext();
  if (role !== "owner")
    return <p>Company operations are available to the workspace owner.</p>;
  const [people, shifts] = await Promise.all([
    db
      .from("company_employees")
      .select("*")
      .eq("organization_id", organization.id)
      .ilike("name", `%${q.replace(/[\\%_]/g, "\\$&")}%`)
      .order("name")
      .limit(200),
    db
      .from("company_shifts")
      .select("*")
      .eq("organization_id", organization.id)
      .order("starts_at", { ascending: false })
      .limit(100),
  ]);
  if (
    missingDatabaseMigration(people.error) ||
    missingDatabaseMigration(shifts.error)
  )
    return <DatabaseUpdate />;
  if (people.error || shifts.error)
    throw Error("Could not load company operations.");
  const employees = people.data ?? [];
  const date = (s: string) =>
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(s));
  return (
    <>
      <PageHeading
        chapters={[
          {
            label: "People",
            detail: "Create a team member’s record",
            action: "Add employee",
            href: "#people",
          },
          {
            label: "Shifts",
            detail: "Plan time for your team",
            action: "Plan shift",
            href: "#schedule",
          },
          {
            label: "Directory",
            count: employees.length,
            detail: "Employee records shown",
            action: "Browse team",
            href: "#directory",
          },
          {
            label: "Schedule",
            count: shifts.data?.length,
            detail: "Recent shifts shown",
            action: "View schedule",
            href: "#shift-list",
          },
        ]}
        eyebrow="Company / People and time"
        title="Keep the team moving."
        description="Private employee records and planned shifts. All times are Eastern."
      />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card id="people" className="p-6">
          <h2 className="mb-4 text-xl font-semibold">Add an employee</h2>
          <EmployeeForm />
          <p className="mt-4 text-xs text-muted-foreground">
            Use work contact details. Tax IDs, bank details and medical
            information do not belong here.
          </p>
          {!blueprint?.navigation.generated && (
            <Link
              className="mt-4 inline-flex min-h-11 items-center text-sm text-primary underline"
              href="/dashboard/workspace#payroll"
            >
              Payroll setup reference
            </Link>
          )}
        </Card>
        <Card id="schedule" className="p-6">
          <h2 className="mb-4 text-xl font-semibold">Schedule a shift</h2>
          <ShiftForm employees={employees} />
          <a
            className="mt-4 inline-flex min-h-11 items-center text-sm text-primary underline"
            href="/api/company/schedule-export"
          >
            Export schedule
          </a>
        </Card>
      </div>
      <Card id="directory" className="mt-6 p-6">
        <h2 className="mb-4 text-xl font-semibold">
          People · first {employees.length} / up to 200
        </h2>
        {employees.length === 0 ? (
          <p>Add your first team member to start planning shifts.</p>
        ) : (
          employees.map((e) => (
            <details key={e.id} className="border-t border-border py-4">
              <summary className="cursor-pointer">
                {e.name}{" "}
                <span className="text-xs text-muted-foreground">
                  {e.department} · {e.status}
                </span>
              </summary>
              <div className="pt-4">
                <EmployeeForm employee={e} />
              </div>
            </details>
          ))
        )}
      </Card>
      <Card id="shift-list" className="mt-6 p-6">
        <h2 className="mb-4 text-xl font-semibold">
          Latest 100 planned shifts
        </h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Scheduled time is a plan, not attendance or payable hours.
        </p>
        {!shifts.data?.length ? (
          <p>No shifts scheduled yet.</p>
        ) : (
          shifts.data.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-4"
            >
              <div>
                <p>
                  {employees.find((e) => e.id === s.employee_id)?.name ??
                    "Team member"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {date(s.starts_at)} → {date(s.ends_at)} · {s.status}
                </p>
              </div>
              {s.status === "scheduled" && <CancelShift id={s.id} />}
            </div>
          ))
        )}
      </Card>
    </>
  );
}
