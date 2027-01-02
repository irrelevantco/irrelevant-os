import { WorkflowRail } from "@/components/workflow-rail";
import { z } from "zod";
import { admissionStateSchema } from "@/lib/admission/contracts";
import { workspaceBlueprint } from "@/lib/workspace/data";
import { BlueprintBuilder } from "@/components/workspace/blueprint-builder";
import Link from "next/link";
import { requireContext } from "@/lib/context";
import { studioPreferences } from "@/lib/studio/data";
import { StudioSetup } from "@/components/studio/company-forms";
import { Card } from "@/components/ui/card";
import { PageHeading } from "@/components/page-heading";
import { DatabaseUpdate } from "@/components/database-update";
export default async function WorkspaceSetup({
  searchParams,
}: {
  searchParams: Promise<{ setup?: string; flow?: string }>;
}) {
  const { setup, flow } = await searchParams;
  const welcome = setup === "welcome";
  const { db, role, organization, user } = await requireContext();
  const settings = await studioPreferences();
  const profile = await workspaceBlueprint();
  const guidedPayroll = !welcome && flow === "company" && role === "owner";
  const legacyPayroll = profile.blueprint
    ? !profile.blueprint.navigation.generated
    : role === "owner";
  const savedSetup =
    role === "owner" && user.app_metadata?.portal_invited === true
      ? z
          .object({
            workspace: z.string(),
            modules: z.array(z.string()),
            plan: z.string(),
          })
          .safeParse((await db.rpc("portal_setup", { org: organization.id })).data)
      : null;
  const admission = admissionStateSchema.safeParse(
    (await db.rpc("company_admission", { payload: { op: "state" } })).data,
  );
  const verifiedSite = admission.success
    ? admission.data.sites.find(
        (s) => s.organization_id === organization.id && s.verified,
      )
    : undefined;
  if (settings.missing || profile.missing) return <DatabaseUpdate />;
  return (
    <>
      <PageHeading
        eyebrow="Workspace / Guided setup"
        title="Make this your studio."
      />
      {guidedPayroll && <WorkflowRail />}
      {savedSetup?.success && !profile.blueprint && (
        <Card className="mb-6 space-y-2 p-5">
          <h2 className="font-semibold">
            {savedSetup.data.workspace} · {savedSetup.data.plan}
          </h2>
          <p>From your Spotlight demo</p>
          <ul className="flex flex-wrap gap-2">
            {savedSetup.data.modules.map((module) => (
              <li key={module} className="rounded-full border px-3 py-1">
                {module}
              </li>
            ))}
          </ul>
        </Card>
      )}
      <div className={welcome ? "mx-auto grid max-w-6xl gap-6" : "grid gap-6"}>
        <div>
          {role === "owner" ? (
            <BlueprintBuilder
              key={profile.revision}
              afterHero={
                <Link
                  href={
                    settings.workflow === "creator"
                      ? "/dashboard/creator"
                      : "/dashboard"
                  }
                  className="mb-5 inline-flex min-h-11 items-center text-sm text-muted-foreground underline"
                >
                  Set up later
                </Link>
              }
              verifiedWebsite={
                verifiedSite ? `https://${verifiedSite.domain}/` : undefined
              }
              organization={organization.name}
              email={user.email ?? "Your account"}
              initial={profile.blueprint}
              revision={profile.revision}
              workflow={settings.workflow}
            />
          ) : (
            <>
              {" "}
              <Link
                href={
                  settings.workflow === "creator"
                    ? "/dashboard/creator"
                    : "/dashboard"
                }
                className="mb-5 inline-flex min-h-11 items-center text-sm text-muted-foreground underline"
              >
                Set up later
              </Link>
              <p>Only the owner can change workspace setup.</p>
            </>
          )}
        </div>
        {!welcome && (legacyPayroll || guidedPayroll) && (
            <Card id="payroll" className="space-y-4 p-6">
              <h2 className="text-lg font-semibold">Payroll preparation</h2>
              {role === "owner" && legacyPayroll && (
                <details>
                  <summary className="min-h-11 cursor-pointer text-sm text-primary">
                    Provider and pay cadence
                  </summary>
                  <StudioSetup
                    settings={settings}
                    locked={Boolean(profile.blueprint)}
                  />
                </details>
              )}
              <p className="text-sm text-muted-foreground">
                Keep your payroll provider while you organize work records here.
              </p>
              <ol className="list-inside list-decimal space-y-3 text-sm">
                <li>Add employee work names and codes.</li>
                <li>Plan shifts and review schedule conflicts.</li>
                <li>Export planned shifts for reconciliation.</li>
                <li>
                  Confirm actual attendance, pay rates and tax setup with your
                  payroll provider.
                </li>
              </ol>
              <p className="text-xs text-muted-foreground">
                Payroll calculation, tax filing, direct deposit and ADP/Kronos
                integrations are not implemented. Schedule exports are not
                payroll submissions.
              </p>
              <Link
                className="inline-block text-primary underline"
                href="/dashboard/company"
              >
                Open company operations →
              </Link>
            </Card>
          )}
      </div>
      {!welcome && (
        <Card id="client-websites" className="mt-6 space-y-4 p-6">
          <h2 className="text-lg font-semibold">
            Company website or company workspace?
          </h2>
          <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
            A website such as atyourrequestcleaning.online stays your public
            website. Switch companies with the workspace switcher inside OS.
            Change connection in the Windows menu selects the OS app server, not
            a client website.
          </p>
          <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
            A Client login button on a website can open a shared client portal
            once client permissions are built. Client sharing and invitations
            are not available yet; creating a workspace does not publish a
            portal or share your internal records.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              className="workflow-bubble"
              href="/dashboard/settings#another-workspace"
            >
              Create a separate company workspace
            </Link>
            <a
              className="workflow-bubble"
              href="https://github.com/irrelevantco/irrelevant-os/blob/main/docs/FRAMER_CLIENT_PORTAL_PROMPT.md"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open the Framer handoff prompt ↗
            </a>
          </div>
        </Card>
      )}
      <div className="mt-6 flex flex-wrap gap-4 text-sm text-primary">
        <Link href="/dashboard/imports">Import contacts</Link>
        <Link href="/dashboard/converter">Convert CSV / XLSX</Link>
        <Link href="/dashboard/connections">Connections</Link>
        <Link href="/dashboard/settings">Account settings</Link>
      </div>
    </>
  );
}
