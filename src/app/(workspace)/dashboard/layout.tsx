import "../../workspace-cards.css";
import { Tide } from "@/components/workspace/tide";
import { WorkerStatus } from "@/components/models/worker-status";
import { PRESETS } from "@/lib/workspace/blueprint";
import { GmailBadge } from "@/components/gmail-badge";
import { accentInk } from "@/lib/workspace/brand";
import { workspaceBlueprint } from "@/lib/workspace/data";
import { WorkflowProvider } from "@/components/workflow-rail";
import { AgentProvider } from "@/components/chat/provider";
import { AgentDock } from "@/components/chat/composer";
import { DirectiveAutoPreparation } from "@/components/agent/directive-panel";
import { studioPreferences } from "@/lib/studio/data";
import { workspaceExperience } from "@/lib/creator/data";
import { headers } from "next/headers";
import { AcquisitionRunner } from "@/components/acquisition/runner";
import { ChevronDown, LogOut, Plus, Search } from "lucide-react";
import Link from "next/link";

import { requireContext } from "@/lib/context";
import { Sidebar, WorkspaceSearch } from "@/components/sidebar";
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
  const counts =
    role === "owner" && setup.workflow === "agency"
      ? await Promise.all([
          db.rpc("playbook_control", {
            org: organization.id,
            payload: { op: "state", call_page: 1 },
          }),
          db
            .from("lead_reply_threads")
            .select("id", { head: true, count: "exact" })
            .eq("organization_id", organization.id)
            .eq("channel", "email")
            .in("classification", ["genuine", "unmatched"])
            .is("reviewed_at", null),
          db
            .from("lead_bookings")
            .select("id", { head: true, count: "exact" })
            .eq("organization_id", organization.id)
            .eq("status", "confirmed")
            .gte("starts_at", new Date().toISOString()),
        ])
      : null;
  const brief = counts?.[0].data as {
    calls_due: number;
    cards: unknown[];
  } | null;
  const switcher = (id: string) =>
    memberships.length > 1 && (
      <form action={switchOrganization} className="flex min-w-0 gap-2">
        <label htmlFor={id} className="sr-only">
          Active organization
        </label>
        <select
          id={id}
          name="organization_id"
          defaultValue={organization.id}
          className="min-w-0 max-w-full rounded border border-border bg-card p-1.5 text-base sm:text-xs"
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
    );
  const logout = (
    <form action={signOut}>
      <Button size="sm" variant="ghost" aria-label="Sign out" title="Sign out">
        <LogOut /> Sign out
      </Button>
    </form>
  );
  const shell = (
    <div
      className={`workspace-shell surface-canvas min-h-screen ${role === "owner" ? "ir-has-agent" : ""}`}
    >
      <Tide />
      {role === "owner" && automaticEnabled && (
        <AcquisitionRunner
          desktop={
            process.env.IRRELEVANT_DESKTOP === "true" ||
            ((await headers()).get("user-agent")?.includes("Electron/") ??
              false)
          }
        />
      )}
      <div className="min-w-0 md:ml-[222px] xl:ml-[246px]">
        <header className="shell-tools">
          <Sidebar
            counts={{
              playbook: brief?.cards
                ? brief.cards.length +
                  " drafts · " +
                  brief.calls_due +
                  (brief.calls_due === 1 ? " call" : " calls")
                : undefined,
              replies: counts?.[1].count ?? undefined,
              booked: counts?.[2].count ?? undefined,
            }}
            navigation={blueprint?.navigation}
            organization={organization.name}
            kind={experience.kind}
            creatorOwner={role === "owner"}
            workflow={setup.workflow}
          />
          <WorkspaceSearch workflow={setup.workflow} />
          <button
            type="button"
            className="mobile-search md:hidden"
            aria-label="Open search"
            popoverTarget="header-search"
          >
            <Search size={20} />
          </button>
          <div
            id="header-search"
            popover="auto"
            className="surface-glass shell-popover"
          >
            <WorkspaceSearch workflow={setup.workflow} />
          </div>
          <button
            type="button"
            popoverTarget="mobile-account"
            className="workspace-identity"
            title="Workspace and sign out"
          >
            <span className="hidden md:block">
              Private ·{" "}
              <span aria-label="Current workspace experience">
                {blueprint ? PRESETS[blueprint.preset].label : experience.kind}{" "}
                workspace
              </span>
            </span>
            <strong>
              <span className="hidden sm:inline">{organization.name}</span>
              <span className="sm:hidden">Account</span>
            </strong>
            <ChevronDown size={16} aria-hidden />
          </button>
          <div
            id="mobile-account"
            key={organization.id}
            popover="auto"
            className="surface-glass shell-popover space-y-4"
          >
            <strong>{organization.name}</strong>
            {blueprint?.identity.brand && (
              <span
                className="block max-w-full rounded-full px-3 py-1 text-xs font-semibold"
                style={{
                  backgroundColor: blueprint.identity.brand.accent,
                  color: accentInk(blueprint.identity.brand.accent),
                }}
              >
                {blueprint.identity.brand.name || organization.name}
              </span>
            )}
            {switcher("org-switch")}
            {logout}
          </div>
          {role === "owner" && (
            <>
              <Link href="/dashboard/connections" className="shell-status">
                <span className="md:hidden" aria-hidden>
                  Gmail
                </span>
                <GmailBadge />
              </Link>
              <Link
                href="/dashboard/agents?panel=settings"
                className="shell-status"
              >
                <span className="md:hidden" aria-hidden>
                  PC
                </span>
                <WorkerStatus />
              </Link>
            </>
          )}
          {role === "owner" && <AgentDock />}
          <Button asChild variant="outline" size="sm">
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
              <span className="max-md:sr-only">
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
              </span>
            </Link>
          </Button>
        </header>
        <main
          id="main"
          className="mx-auto max-w-[1600px] px-5 pt-7 pb-24 md:px-7 md:pt-8"
        >
          <ShellEntrance part="content">
            <WorkspaceTransition>
              <WorkflowProvider owner={role === "owner"}>
                {children}
              </WorkflowProvider>
            </WorkspaceTransition>
          </ShellEntrance>
        </main>
        {role === "owner" && (
          <>
            <DirectiveAutoPreparation />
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
