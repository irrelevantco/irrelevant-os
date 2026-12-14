import { WindowsUpdates } from "@/components/windows-updates";
import { Sessions } from "@/components/models/sessions";
import { workspaceExperience, creatorProfile } from "@/lib/creator/data";
import { WorkspaceExperienceForm } from "@/components/creator/forms";
import { supabaseConfig } from "@/lib/supabase/config";
import { requireContext } from "@/lib/context";
import { PageHeading } from "@/components/page-heading";
import { OrganizationForm } from "@/components/forms";
import { InstallApp } from "@/components/install-app";
import Link from "next/link";
import { PCSetupGuide } from "@/components/pc-setup-guide";
export const metadata = { title: "Settings" };
const categories = [
  ["settings-pc", "PC & models"],
  ["settings-workspace", "Workspace identity"],
  ["settings-account", "Account & access"],
  ["settings-phone", "Phone access"],
  ["another-workspace", "Add a workspace"],
];
export default async function Settings() {
  const { organization, user, role } = await requireContext();
  const experience = await workspaceExperience();
  const profile =
    role === "owner" && !experience.missing ? await creatorProfile() : null;
  const backend = supabaseConfig().url;
  const appUrl = process.env.APP_URL;
  const hostedUrl =
    appUrl?.startsWith("https://") && backend?.startsWith("https://")
      ? new URL(appUrl).origin
      : null;
  return (
    <>
      <PageHeading
        chapters={categories.map(([id, label], i) => ({
          label,
          detail: [
            "Connect your desktop tools",
            "Choose how your team works",
            "Manage access to your account",
            "Set up your mobile device",
            "Create another company space",
          ][i],
          href: "#" + id,
          action: "Open settings",
        }))}
        eyebrow="Workspace / Settings"
        title="A solid foundation."
        description="Choose what to change. Your workspace, sign-in, PC and connected services each have a clear place."
      />
      <nav
        aria-label="Settings categories"
        className="mb-6 flex max-w-5xl flex-wrap gap-2"
      >
        {categories.map(([id, label]) => (
          <a className="workflow-bubble" key={id} href={`#${id}`}>
            {label}
          </a>
        ))}
      </nav>
      <div className="grid max-w-5xl gap-3">
        <WindowsUpdates />
        <Sessions />
        <details className="workspace-disclosure">
          <summary>
            PC & models{" "}
            <span className="settings-summary-hint">
              Desktop connection, Studio and Agent
            </span>
          </summary>
          <div className="disclosure-body" id="settings-pc">
            {role === "owner" ? (
              <PCSetupGuide />
            ) : (
              <p>
                Ask the workspace owner to configure the PC connection and
                production runtime.
              </p>
            )}
            <Link
              href="/dashboard/agents?panel=settings&flow=setup"
              className="mt-4 inline-flex min-h-11 items-center text-sm text-primary underline"
            >
              Open iR Agent settings and memory
            </Link>
          </div>
        </details>
        <details className="workspace-disclosure">
          <summary>
            Workspace identity{" "}
            <span className="settings-summary-hint">
              Experience and organization name
            </span>
          </summary>
          <div
            id="settings-workspace"
            className="disclosure-body grid gap-6 md:grid-cols-2"
          >
            <section>
              <h2 className="mb-3 font-semibold">Workspace experience</h2>
              <p className="mb-4 text-sm leading-6 text-muted-foreground">
                One account can own separate Business, Creator and Agency
                workspaces. Experience choices keep the same membership
                permissions and existing records.
              </p>
              {experience.missing ? (
                <p>
                  Apply the creator-foundation database update before changing
                  experiences.
                </p>
              ) : role === "owner" ? (
                <WorkspaceExperienceForm
                  kind={experience.kind}
                  revision={experience.revision}
                />
              ) : (
                <p className="capitalize">
                  {experience.kind} · Ask the owner to change this experience.
                </p>
              )}
              {(experience.kind === "creator" || profile) &&
                role === "owner" && (
                  <Link
                    className="mt-4 block text-sm text-primary underline"
                    href="/dashboard/creator"
                  >
                    Open private creator profile
                  </Link>
                )}
            </section>
            <section>
              <h2 className="mb-3 font-semibold">Organization</h2>
              {role === "owner" ? (
                <OrganizationForm name={organization.name} />
              ) : (
                <p>
                  {organization.name} · Contact the owner to rename this
                  workspace.
                </p>
              )}
              <p className="mt-4 text-xs leading-6 text-muted-foreground">
                Use the workspace switcher at the top of the app to move between
                companies. Change connection in the Windows menu chooses the
                application server, not the company website.
              </p>
            </section>
          </div>
        </details>
        <details className="workspace-disclosure">
          <summary>
            Account & access{" "}
            <span className="settings-summary-hint">
              Sign-in and connected services
            </span>
          </summary>
          <div className="disclosure-body space-y-4" id="settings-account">
            <h2 className="font-semibold">Your account</h2>
            <p className="break-all text-sm">{user.email}</p>
            <p className="text-sm text-muted-foreground">
              Workspace role: {role}. Each workspace has its own membership and
              records. Connecting Google is separate from signing in to this
              application.
            </p>
            <p className="break-all text-xs text-muted-foreground">
              Organization ID: {organization.id}
            </p>
            <div className="flex flex-wrap gap-2">
              <Link className="workflow-bubble" href="/dashboard/connections">
                Manage Google connections
              </Link>
              <Link
                className="workflow-bubble"
                href="/dashboard/workspace#client-websites"
              >
                Plan a client website login
              </Link>
            </div>
          </div>
        </details>
        <details className="workspace-disclosure">
          <summary>
            Phone access{" "}
            <span className="settings-summary-hint">
              Hosted workspace and Home Screen
            </span>
          </summary>
          <div className="disclosure-body" id="settings-phone">
            <h2 className="mb-4 font-semibold">Use it on your phone</h2>
            <InstallApp hostedUrl={hostedUrl} />
          </div>
        </details>
        <details className="workspace-disclosure">
          <summary>
            Add a workspace{" "}
            <span className="settings-summary-hint">
              Separate Business, Creator or Agency records
            </span>
          </summary>
          <div className="disclosure-body" id="another-workspace">
            <h2 className="mb-3 font-semibold">
              Add a Business or Creator workspace
            </h2>
            <p className="mb-5 text-sm leading-6 text-muted-foreground">
              Use this same login for both capacities. Each workspace has its
              own data and memberships. You’ll switch into the new workspace
              after creation. Use the workspace switcher to return without
              another login. Creating a company workspace does not publish a
              client portal or invite a client.
            </p>
            <OrganizationForm />
          </div>
        </details>
      </div>
    </>
  );
}
