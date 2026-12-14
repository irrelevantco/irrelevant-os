import { WorkerStatus } from "@/components/models/worker-status";
import { PRESETS } from "@/lib/workspace/blueprint";
import { accentInk } from "@/lib/workspace/brand";
import { workspaceBlueprint } from "@/lib/workspace/data";
import { WorkflowRail } from "@/components/workflow-rail";
import { AgentProvider } from "@/components/chat/provider";
import { AgentDock } from "@/components/chat/composer";
import { DirectiveAutoPreparation } from "@/components/agent/directive-panel";
import { studioPreferences } from "@/lib/studio/data";
import { workspaceExperience } from "@/lib/creator/data";
import { headers } from "next/headers";
import { AcquisitionRunner } from "@/components/acquisition/runner";
import { LogOut, Plus } from "lucide-react";
import Link from "next/link";
import { WorkspaceBreadcrumb } from "@/components/workspace-breadcrumb";
import { requireContext } from "@/lib/context";
import { Sidebar } from "@/components/sidebar";
import { Button } from "@/components/ui/button";
import { signOut, switchOrganization } from "@/app/actions";
import { ShellEntrance } from "@/components/studio/motion/primitives";
import { WorkspaceTransition } from "@/components/workspace-transition";
export const dynamic = "force-dynamic";
export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { db, organization, memberships, role, user } = await requireContext();
  const [experience, setup, automatic, engine] = await Promise.all([
    workspaceExperience(),
    studioPreferences(),
    role === "owner"
      ? db.rpc("acquisition_state", {
          org: organization.id,
          payload: { metrics_only: true },
        })
      : Promise.resolve(null),
    role === "owner"
      ? db.rpc("engine_control", {
          org: organization.id,
          payload: { op: "policy_status" },
        })
      : Promise.resolve(null),
  ]);
  const { blueprint } = await workspaceBlueprint();
  const automaticEnabled =
    (engine?.data as { enabled?: boolean } | null)?.enabled === true ||
    (automatic?.data as { settings?: { enabled?: boolean } } | null)?.settings
      ?.enabled === true;
  const unread =
    role === "owner" && setup.workflow === "agency"
      ? (
          await db
            .from("lead_reply_threads")
            .select("id", { head: true, count: "exact" })
            .eq("organization_id", organization.id)
            .in("classification", ["genuine", "unmatched"])
            .is("reviewed_at", null)
        ).count
      : 0;
  const shell = (
    <div
      className={`workspace-shell min-h-screen ${role === "owner" ? "ir-has-agent" : ""}`}
    >
      {role === "owner" && automaticEnabled && (
        <AcquisitionRunner
          desktop={
            process.env.IRRELEVANT_DESKTOP === "true" ||
            ((await headers()).get("user-agent")?.includes("Electron/") ??
              false)
          }
        />
      )}
      <div className="min-w-0 md:ml-[240px]">
        <header className="flex min-h-[48px] flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-2 md:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <Sidebar
              navigation={blueprint?.navigation}
              organization={organization.name}
              kind={experience.kind}
              creatorOwner={role === "owner"}
              workflow={setup.workflow}
            />
            <ShellEntrance
              part="header"
              className="flex min-w-0 items-center gap-3"
            >
              <WorkspaceBreadcrumb />
              <span
                className="text-[10px] capitalize text-muted-foreground"
                aria-label="Current workspace experience"
              >
                {blueprint ? PRESETS[blueprint.preset].label : experience.kind}{" "}
                workspace
              </span>
            </ShellEntrance>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {role === "owner" && setup.workflow === "agency" && (
              <Link
                className="inline-flex min-h-12 items-center rounded-full border border-border px-4 text-base text-primary"
                href="/dashboard/replies"
              >
                Replies &amp; Warm Leads {unread ? " · " + unread : ""}
              </Link>
            )}
            {role === "owner" && <WorkerStatus />}
            {blueprint?.identity.brand && (
              <span
                className="max-w-40 truncate rounded-full px-3 py-1 text-xs font-semibold"
                style={{
                  backgroundColor: blueprint.identity.brand.accent,
                  color: accentInk(blueprint.identity.brand.accent),
                }}
              >
                {blueprint.identity.brand.name || organization.name}
              </span>
            )}
            {memberships.length > 1 && (
              <form action={switchOrganization} className="flex min-w-0 gap-2">
                <label htmlFor="org-switch" className="sr-only">
                  Active organization
                </label>
                <select
                  id="org-switch"
                  name="organization_id"
                  defaultValue={organization.id}
                  className="max-w-32 rounded border border-border bg-card p-1.5 text-base sm:text-xs"
                >
                  {memberships.map((m) => (
                    <option key={m.organization.id} value={m.organization.id}>
                      {m.organization.name}
                    </option>
                  ))}
                </select>
                <Button size="sm" variant="outline" type="submit">
                  Switch
                </Button>
              </form>
            )}
            <span className="hidden items-center gap-2 text-xs text-muted-foreground xl:inline-flex">
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-primary"
              />
              Private workspace
            </span>
            <Button asChild size="sm">
              <Link
                href={
                  blueprint?.preset === "manufacturing"
                    ? "/dashboard/operations?kind=production"
                    : blueprint?.preset === "staffing"
                      ? "/dashboard/operations?kind=applicants"
                      : blueprint?.preset === "service"
                        ? "/dashboard/operations?kind=jobs"
                        : setup.workflow === "company"
                          ? "/dashboard/company#people"
                          : setup.workflow === "creator"
                            ? "/dashboard/studio"
                            : "/dashboard/leads/new"
                }
              >
                <Plus />
                {blueprint?.preset === "manufacturing"
                  ? "Add order"
                  : blueprint?.preset === "staffing"
                    ? "Add applicant"
                    : blueprint?.preset === "service"
                      ? "Add service job"
                      : setup.workflow === "company"
                        ? "Add employee"
                        : setup.workflow === "creator"
                          ? "Create content"
                          : "New business"}
              </Link>
            </Button>
            <form action={signOut}>
              <Button
                size="icon"
                variant="ghost"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut />
              </Button>
            </form>
          </div>
        </header>
        <main
          id="main"
          className="mx-auto max-w-[1600px] px-5 py-7 md:px-7 md:py-8"
        >
          <ShellEntrance part="content">
            <WorkspaceTransition>
              <WorkflowRail owner={role === "owner"} />
              {children}
            </WorkspaceTransition>
          </ShellEntrance>
        </main>
        {role === "owner" && (
          <>
            <DirectiveAutoPreparation />
            <AgentDock />
          </>
        )}
        <footer className="mx-5 flex flex-wrap justify-between gap-2 border-t border-border py-5 text-[10px] text-muted-foreground md:mx-7">
          <span>iRRELEVANT OS / Build your position.</span>
          <span>
            Private workspace · Times shown in Eastern Time · Map data:{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              © OpenStreetMap contributors / ODbL
            </a>
          </span>
        </footer>
      </div>
    </div>
  );
  return role === "owner" ? (
    <AgentProvider
      key={`${organization.id}:${user.id}`}
      organizationId={organization.id}
    >
      {shell}
    </AgentProvider>
  ) : (
    shell
  );
}
