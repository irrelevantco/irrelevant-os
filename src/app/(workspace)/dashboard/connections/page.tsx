import { headers } from "next/headers";
import Link from "next/link";
import { requireContext } from "@/lib/context";
import { googleStatus, googleConfigured } from "@/lib/acquisition/google";
import { googleRuntime } from "@/lib/acquisition/google-runtime";
import {
  GoogleSignIn,
  VerifyGoogleConnection,
} from "@/components/acquisition/google-health";
import { acquisitionSchema } from "@/lib/acquisition/state";
import { missingDatabaseMigration } from "@/lib/database-failure";
import { DatabaseUpdate } from "@/components/database-update";
import { PageHeading } from "@/components/page-heading";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { THREAD_READ_SCOPE } from "@/lib/engine/contracts";
import {
  AutomationForm,
  DisconnectGoogleForm,
} from "@/components/acquisition/forms";
export const metadata = { title: "Connections and automation" };
export default async function Connections({
  searchParams,
}: {
  searchParams: Promise<{ google?: string }>;
}) {
  const { db, organization, role } = await requireContext(),
    query = await searchParams;
  const result = await db.rpc("acquisition_state", { org: organization.id });
  if (missingDatabaseMigration(result.error)) return <DatabaseUpdate />;
  if (result.error) throw Error("Could not load acquisition controls.");
  const nativeView =
    (await headers()).get("user-agent")?.includes("Electron/") ?? false;
  const data = acquisitionSchema.parse(result.data),
    google = role === "owner" ? await googleStatus(db, organization.id) : null,
    configured = googleConfigured();
  const connected = google?.state === "connected";
  const saved = Boolean(google && google.state !== "disconnected");
  return (
    <>
      <PageHeading
        chapters={[
          {
            label: "Google",
            detail: "Check Gmail and Calendar access",
            action: "View connection",
            href: "#google-account",
          },
          ...(role === "owner"
            ? [
                {
                  label: "Controls",
                  detail: "Review acquisition limits",
                  action: "View controls",
                  href: "#hourly-controls",
                },
              ]
            : []),
          {
            label: "Delivery",
            detail: "Review recent email delivery",
            action: "Open history",
            href: "#delivery-log",
          },
        ]}
        eyebrow="Operations / Connections"
        title={
          connected
            ? "Google connected"
            : google?.state === "disconnected"
              ? "Google disconnected"
              : "Connections"
        }
        description="Connect Gmail and Calendar. You approve each email and invitation separately."
      />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card id="google-account" className="min-w-0 space-y-5 p-6">
          <h2 className="text-lg">Google account</h2>
          <p>
            {google?.state === "connected"
              ? "Google connected"
              : "Check your Google connection before sending."}
          </p>
          <details>
            <summary>Advanced · Account details</summary>
            <dl className="space-y-2 break-words text-sm">
              <div>
                <dt className="text-muted-foreground">Active runtime</dt>
                <dd>{googleRuntime()}</dd>
              </div>
              {role === "owner" && (
                <>
                  <div>
                    <dt className="text-muted-foreground">
                      Verified sender email
                    </dt>
                    <dd>{google?.sender_email ?? "Not verified"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Connection state</dt>
                    <dd>{google?.state ?? "disconnected"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Last verified</dt>
                    <dd>
                      {google?.last_verified_at
                        ? new Date(google.last_verified_at).toLocaleString(
                            "en-US",
                            { timeZone: "America/New_York" },
                          ) + " ET"
                        : "Never — verify or reconnect"}
                    </dd>
                  </div>
                </>
              )}
            </dl>
          </details>
          <p className="text-xs leading-6 text-muted-foreground">
            {connected
              ? "Verified mailbox and sender identity saved for this owner/runtime. Encrypted credentials remain server-only."
              : google?.state === "missing_sender_identity"
                ? "Save sender name, the matching verified email and a real postal address in Agent control. Legacy connections need Verify Connection first."
                : google?.state === "token_expired"
                  ? "The token is expired or unverified. Verify Connection can refresh it; reconnect if Google rejects access."
                  : "No verified connection in this runtime. Connect Google below."}{" "}
            Requested permissions: verified account email, send Gmail, check
            calendar availability, and manage events on calendars you own. No
            mailbox-reading permission is included in the basic connection.
          </p>
          {query.google && (
            <p role="status" className="text-sm text-primary">
              {query.google === "connected"
                ? "Google consent saved. Verify Connection and complete any sender-identity requirements."
                : "Connection was not completed. Check the OAuth setup and consented account; no sending was enabled."}
            </p>
          )}
          {role === "owner" && (
            <>
              {configured ? (
                <GoogleSignIn
                  nativeView={nativeView}
                  autoStart={query.google === "signin"}
                />
              ) : (
                <details className="text-xs leading-6 text-muted-foreground">
                  <summary>Advanced · Set up Google sign-in</summary>
                  <p>
                    Google OAuth setup is still required. For a Windows bundle,
                    choose Workspace → Import Google OAuth setup… and select an
                    official Desktop OAuth client JSON. Then choose Workspace →
                    Open Google connection in browser… and sign in there. The
                    browser completes Google consent flow.
                  </p>
                  <p className="mt-3">
                    For a hosted app, configure GOOGLE_CLIENT_ID,
                    GOOGLE_CLIENT_SECRET and OAUTH_TOKEN_ENCRYPTION_KEY on the
                    host and register the exact callback shown in the setup
                    guide. Never paste secrets into chat.
                  </p>
                </details>
              )}
              {saved && <VerifyGoogleConnection />}
              {saved && <DisconnectGoogleForm />}
              {configured && !nativeView && (
                <form
                  method="post"
                  action="/api/integrations/google/start"
                  className="space-y-3 border-t border-border pt-4"
                >
                  <p className="text-xs leading-6 text-muted-foreground">
                    The acquisition engine needs an additional Gmail read-only
                    grant to check replies in CRM-tracked outbound threads and
                    count sent-message IDs. It does not auto-reply to unrelated
                    inbox mail. This permission requires new Google consent.
                    Google grants mailbox-wide read access and Calendar event
                    editing. Manual reply checks import tracked conversations
                    and Spotlight inbox threads into this workspace. Use a
                    dedicated mailbox.
                  </p>
                  <input type="hidden" name="mailbox" value="on" />
                  <Button variant="outline" type="submit">
                    {google?.scopes.includes(THREAD_READ_SCOPE)
                      ? "Renew tracked-reply permission"
                      : "Connect Gmail replies for the engine"}
                  </Button>
                </form>
              )}
              {nativeView && (
                <p className="text-xs leading-6 text-muted-foreground">
                  For tracked replies, choose Workspace → Open Google connection
                  in browser…, sign in to this same workspace, then select
                  “Connect Gmail replies for the engine”.
                </p>
              )}
            </>
          )}
          <Link
            href="https://github.com/irrelevantco/irrelevant-os/blob/main/docs/GOOGLE_INTEGRATION.md"
            className="block text-sm text-primary underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            Google setup guide
          </Link>
          <Link
            href="/dashboard/agents"
            className="block text-sm text-primary underline"
          >
            Configure sender name and postal address
          </Link>
        </Card>
        {role === "owner" && (
          <Card id="hourly-controls" className="min-w-0 p-6">
            <h2 className="mb-5 text-lg">Hourly acquisition controls</h2>
            <AutomationForm
              settings={data.settings}
              googleConnected={Boolean(
                connected &&
                google?.scopes.includes(
                  "https://www.googleapis.com/auth/gmail.send",
                ),
              )}
            />
            <p className="mt-5 text-xs leading-6 text-muted-foreground">
              Last automation heartbeat:{" "}
              {data.settings?.last_tick_at
                ? new Intl.DateTimeFormat("en-US", {
                    timeZone: "America/New_York",
                    dateStyle: "short",
                    timeStyle: "short",
                  }).format(new Date(data.settings.last_tick_at)) + " ET"
                : "not run"}
              . Desktop automation requires the app open, the PC awake, backend
              running and an owner signed in. Browser automation requires an
              open page. No unattended hosted worker is configured.
            </p>
          </Card>
        )}
      </div>
      <Card id="delivery-log" className="mt-6 p-6">
        <h2 className="mb-4 text-lg">Email delivery history / latest 50</h2>
        {!data.deliveries.length ? (
          <p className="text-sm text-muted-foreground">
            No email deliveries recorded.
          </p>
        ) : (
          <ul className="space-y-4">
            {data.deliveries.map((d) => (
              <li className="border-t border-border pt-4" key={d.id}>
                <p className="break-all text-sm">
                  {d.recipient} · {d.subject}
                </p>
                <p className="mt-2 text-xs text-primary">{d.status}</p>
                {d.error && (
                  <p className="mt-2 text-xs text-red-300">{d.error}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
