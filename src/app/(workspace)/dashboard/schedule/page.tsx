import { WorkflowRail } from "@/components/workflow-rail";
import { Calendar } from "@/components/workspace/calendar";
import { workspaceBlueprint } from "@/lib/workspace/data";
import { ShiftForm } from "@/components/studio/company-forms";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { requireContext } from "@/lib/context";
import { acquisitionSchema } from "@/lib/acquisition/state";
import { connection } from "@/lib/acquisition/google";
import { missingDatabaseMigration } from "@/lib/database-failure";
import { DatabaseUpdate } from "@/components/database-update";
import { PageHeading } from "@/components/page-heading";
import { Card } from "@/components/ui/card";
import {
  MeetingForm,
  CalendarForm,
  CancelMeetingForm,
  CancelGoogleMeetingForm,
} from "@/components/acquisition/forms";
export const metadata = { title: "Calls and meetings" };
export default async function Schedule({
  searchParams,
}: {
  searchParams: Promise<{ prospect?: string; view?: string; flow?: string }>;
}) {
  const eastern = (date: Date) =>
    date.toLocaleDateString("sv-SE", { timeZone: "America/New_York" });
  const format = (value: string) =>
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value));
  const query = await searchParams;
  const { db, organization, role } = await requireContext();
  const { blueprint } = await workspaceBlueprint();
  if (
    blueprint?.navigation.generated &&
    blueprint.navigation.items.some((i) => i.id === "shifts" && i.visible) &&
    !query.prospect &&
    query.view !== "calls"
  ) {
    const [result, shifts] = await Promise.all([
      db
        .from("company_employees")
        .select("*")
        .eq("organization_id", organization.id)
        .eq("status", "active")
        .order("name")
        .limit(200),
      db
        .from("company_shifts")
        .select("id,starts_at,ends_at,employee_id,status")
        .eq("organization_id", organization.id)
        .order("starts_at", { ascending: false })
        .limit(100),
    ]);
    if (result.error) throw Error("Could not load team members.");
    return (
      <>
        <PageHeading
          eyebrow="Team / Schedule"
          title="Plan a shift"
          description="Choose a team member, day and shift in Eastern time."
          action={
            <Link
              href="/dashboard/schedule?view=calls"
              className="workflow-bubble"
            >
              Calls and meetings ↗
            </Link>
          }
        />
        <div className="grid gap-5 xl:grid-cols-2 items-start">
          <Card className="min-w-0 p-5">
            {shifts.error ? (
              <p role="alert">Could not load shifts.</p>
            ) : (
              <Calendar
                kind="shifts"
                today={eastern(new Date())}
                dates={shifts.data.map((t) => eastern(new Date(t.starts_at)))}
              >
                {shifts.data.map((t) => (
                  <Card key={t.id} className="p-4">
                    <h3>
                      {result.data.find((e) => e.id === t.employee_id)?.name ??
                        "Team shift"}
                    </h3>
                    <p>
                      {format(t.starts_at)} – {format(t.ends_at)} ET
                    </p>
                    <p>{t.status}</p>
                  </Card>
                ))}
              </Calendar>
            )}
          </Card>
          <Card className="min-w-0 space-y-5 p-6">
            {result.data.length ? (
              <ShiftForm employees={result.data} />
            ) : (
              <Link
                className="workflow-bubble"
                href="/dashboard/company#people"
              >
                Add your first employee ↗
              </Link>
            )}
            <Link
              className="min-h-12 inline-flex items-center underline"
              href="/dashboard/company#shift-list"
            >
              Review scheduled shifts
            </Link>
          </Card>
        </div>
      </>
    );
  }
  const requested = z.uuid().safeParse(query.prospect);
  const [result, leads, focused] = await Promise.all([
    db.rpc("acquisition_state", { org: organization.id }),
    (async () => {
      const page = (offset: number) =>
        db
          .from("leads")
          .select("id,business:businesses!inner(name)")
          .eq("organization_id", organization.id)
          .not("status", "in", "(Won,Lost,Suppressed)")
          .order("created_at", { ascending: false })
          .order("id")
          .range(offset, offset + 499);
      const first = await page(0);
      if (first.error) return first;
      let length = first.data.length;
      while (length === 500) {
        const more = await page(first.data.length);
        if (more.error) return more;
        length = more.data.length;
        first.data.push(...more.data);
      }
      return first;
    })(),
    requested.success
      ? db
          .from("leads")
          .select("id,business:businesses!inner(name)")
          .eq("organization_id", organization.id)
          .eq("id", requested.data)
          .not("status", "in", "(Won,Lost,Suppressed)")
          .maybeSingle()
      : Promise.resolve(null),
  ]);
  if (missingDatabaseMigration(result.error)) return <DatabaseUpdate />;
  if (result.error || leads.error || focused?.error)
    throw Error("Could not load appointments.");
  const candidates = [
    ...(focused?.data ? [focused.data] : []),
    ...(leads.data ?? []).filter((l) => l.id !== focused?.data?.id),
  ];
  const data = acquisitionSchema.parse(result.data),
    google = role === "owner" ? await connection(db, organization.id) : null;
  const connected = Boolean(
    google?.scopes.includes(
      "https://www.googleapis.com/auth/calendar.events.owned",
    ),
  );
  return (
    <>
      <PageHeading
        action={
          <Link href="/dashboard/pipeline" className="workflow-bubble">
            Open Pipeline
          </Link>
        }
        eyebrow="Sales / Agreed next steps"
        title="Schedule"
        description="Book agreed times only · Mon–Fri, 7 am–3 pm Eastern."
      />
      {query.flow && <WorkflowRail />}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] items-start">
        <Card className="min-w-0 p-3 sm:p-6">
          <Calendar
            today={eastern(new Date())}
            dates={data.meetings.map((m) => eastern(new Date(m.starts_at)))}
          >
            {data.meetings.map((m) => (
              <Card key={m.id} className="min-w-0 p-6">
                <h2 className="text-lg">
                  {m.business_name} / {m.kind}
                </h2>
                <p className="mt-3 text-sm">
                  {format(m.starts_at)} — {format(m.ends_at)} ET
                </p>
                <p className="mt-2 text-xs text-primary">{m.status}</p>
                <p className="mt-4 whitespace-pre-wrap text-xs leading-6">
                  Agreement: {m.agreement_note}
                </p>
                {m.calendar_url && (
                  <a
                    className="mt-4 block text-sm text-primary underline"
                    href={m.calendar_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open Google event
                  </a>
                )}
                {role === "owner" && m.status !== "cancelled" && (
                  <>
                    <CalendarForm
                      id={m.id}
                      email={m.public_email}
                      connected={connected}
                    />
                    {["scheduled", "unknown"].includes(m.status) && (
                      <CancelGoogleMeetingForm
                        id={m.id}
                        connected={connected}
                      />
                    )}
                    {!["syncing", "scheduled", "unknown"].includes(
                      m.status,
                    ) && <CancelMeetingForm id={m.id} />}
                  </>
                )}
              </Card>
            ))}
          </Calendar>{" "}
          <div className="space-y-5">
            <p className="text-xs text-muted-foreground">
              Estimates count once per open lead. Local records do not create a
              Google event until you explicitly approve it.{" "}
              <Link
                href="/dashboard/connections"
                className="text-primary underline"
              >
                Google connection
              </Link>
            </p>
          </div>
        </Card>{" "}
        {role === "owner" && (
          <Card className="min-w-0 p-6">
            <h2 className="mb-5 text-lg">Record an agreed call or meeting</h2>
            <MeetingForm
              key={focused?.data?.id ?? "choose-prospect"}
              requestKey={randomUUID()}
              initialLeadId={focused?.data?.id}
              leads={candidates.map((l) => ({
                id: l.id,
                name: l.business.name,
              }))}
            />
          </Card>
        )}
      </div>
    </>
  );
}
