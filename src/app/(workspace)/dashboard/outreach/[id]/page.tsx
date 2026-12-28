import { Sequence } from "@/components/interaction/sequence";
import { cleanLegacyDraft } from "@/lib/acquisition/draft-validation";
import { randomUUID } from "node:crypto";
import { SendEmailForm } from "@/components/acquisition/forms";
import { messageBody, encodeApprovalBody } from "@/lib/acquisition/contracts";
import { googleStatus } from "@/lib/acquisition/google";
import { sendBlockers } from "@/lib/acquisition/send-readiness";
import { acquisitionSchema } from "@/lib/acquisition/state";
import Link from "next/link";
import { requireContext } from "@/lib/context";
import { researchLead, growthReview } from "@/lib/research-data";
import { PageHeading } from "@/components/page-heading";
import { Card } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { OutreachDraftForm } from "@/components/research/review-form";
import { initialOutreach, PILLARS, pointSchema } from "@/lib/reviews";
import { ContactEventForm } from "@/components/agents/forms";
import { missingDatabaseMigration } from "@/lib/database-failure";
import { DatabaseUpdate } from "@/components/database-update";
export const metadata = { title: "Draft preparation" };
export default async function Preparation({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const lead = await researchLead(id);
  const [{ review, points }, { db, organization, role }] = await Promise.all([
    growthReview(id),
    requireContext(),
  ]);
  const result = await db
    .from("outreach_drafts")
    .select("*")
    .eq("organization_id", organization.id)
    .eq("lead_id", id)
    .single();
  if (result.error) throw new Error("Could not load outreach draft.");
  const events = await db
    .from("contact_events")
    .select("id,kind,occurred_at,note")
    .eq("organization_id", organization.id)
    .eq("lead_id", id)
    .order("created_at", { ascending: false })
    .limit(20);
  if (missingDatabaseMigration(events.error)) return <DatabaseUpdate />;
  if (events.error)
    throw new Error(
      "Could not load contact history. Apply the agent migration.",
    );
  const [settings, controls] = await Promise.all([
    db
      .from("agent_settings")
      .select("*")
      .eq("organization_id", organization.id)
      .maybeSingle(),
    db.rpc("acquisition_state", { org: organization.id }),
  ]);
  if (missingDatabaseMigration(controls.error)) return <DatabaseUpdate />;
  if (settings.error || controls.error)
    throw new Error(
      "Could not load sending controls. No sending approval is available.",
    );
  const google =
    role === "owner" ? await googleStatus(db, organization.id) : null;
  let approvedBody = "";
  try {
    approvedBody = messageBody(
      result.data.email_draft,
      settings.data?.sender_name ?? "",
      settings.data?.postal_address ?? "",
    );
  } catch {}
  const sendingSettings = acquisitionSchema.parse(controls.data);
  const blockers = sendBlockers(
    {
      googleConnected: google?.state === "connected",
      gmailSendGranted: Boolean(
        google?.scopes.includes("https://www.googleapis.com/auth/gmail.send"),
      ),
      sendingEnabled: sendingSettings.settings?.sending_enabled ?? false,
      agentsPaused: settings.data?.paused ?? true,
      reviewApproved: Boolean(review.approved_at),
      savedDraft: result.data.email_draft.trim()
        ? result.data.email_draft + "\n" + result.data.call_script
        : "",
      recipient: lead.business.email,
      senderName: settings.data?.sender_name ?? "",
      senderEmail: settings.data?.sender_email ?? "",
      postalAddress: settings.data?.postal_address ?? "",
      leadStatus: lead.status,
    },
    id,
  );
  const canSend = blockers.length === 0;
  const draft = result.data.email_draft
    ? cleanLegacyDraft(result.data)
    : {
        ...result.data,
        ...initialOutreach(
          lead.business.name,
          lead.business.industry,
          lead.business.location,
        ),
      };
  const verifiedDetails = points
    .filter(
      (p) =>
        p.verification_status === "verified" &&
        pointSchema.safeParse(p).success,
    )
    .map((p) => ({
      id: p.id,
      observation: p.observation,
      source_url: p.source_url!,
    }));
  return (
    <>
      <Link
        href="/dashboard/outreach"
        className="mb-5 inline-block text-xs text-muted-foreground underline"
      >
        ← Outreach preparation
      </Link>
      <PageHeading
        chapters={[
          {
            label: "Draft",
            detail: "Write a sourced introduction",
            action: "Review draft",
            href: "#outreach-draft",
          },
          {
            label: "Outreach",
            detail: "Browse other businesses",
            action: "Open Outreach",
            href: "/dashboard/outreach",
          },
        ]}
        eyebrow="Outreach / Exact-message approval"
        title={lead.business.name}
        description="Write a sourced introduction, save it, then review delivery separately."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={lead.status} />
            <Badge>Draft status enforced</Badge>
          </div>
        }
      />
      <ol
        aria-label="Draft workflow"
        className="mb-6 grid grid-cols-3 gap-2 text-xs"
      >
        <li>
          <Link
            className="flex min-h-14 flex-col justify-center gap-1 rounded-lg border border-border px-3 py-2"
            href={`/dashboard/research/${id}`}
          >
            <span className="font-semibold">01 · Evidence</span>
            <span className="text-muted-foreground">
              {review.approved_at
                ? "Review approved"
                : `${verifiedDetails.length} verified · needs approval`}
            </span>
          </Link>
        </li>
        <li>
          <a
            className="flex min-h-14 flex-col justify-center gap-1 rounded-lg border border-primary/30 px-3 py-2"
            href="#outreach-draft"
          >
            <span className="font-semibold text-primary">02 · Write draft</span>
            <span className="text-muted-foreground">Edit and save below</span>
          </a>
        </li>
        <li>
          {role === "owner" ? (
            <a
              className="flex min-h-14 flex-col justify-center gap-1 rounded-lg border border-border px-3 py-2"
              href="#delivery-approval"
            >
              <span className="font-semibold">03 · Delivery</span>
              <span className="text-muted-foreground">
                {canSend
                  ? "Separate approval"
                  : `${blockers.length} requirements`}
              </span>
            </a>
          ) : (
            <div className="flex min-h-14 flex-col justify-center gap-1 rounded-lg border border-border px-3 py-2">
              <span className="font-semibold">03 · Delivery</span>
              <span className="text-muted-foreground">
                Owner review required
              </span>
            </div>
          )}
        </li>
      </ol>
      <Sequence
        label="Outreach steps"
        labels={["Evidence", "Write draft", "Delivery"]}
      >
        <div className="min-w-0 space-y-4">
          <Card className="p-5">
            <h2 className="mb-4 text-base">Public contact information</h2>
            <dl className="space-y-3 text-sm">
              {[
                ["Email", lead.business.email],
                ["Phone", lead.business.phone],
                ["Website", lead.business.website],
                ["Location", lead.business.location],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="mt-1 break-words">
                    {value ?? "Not recorded"}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 text-xs leading-6 text-muted-foreground">
              Supplied contact information has not been independently verified.
              Confirm the correct recipient before future outreach.
            </p>
          </Card>
          <details className="workspace-disclosure">
            <summary>
              Three-point review{" "}
              <span className="mr-auto text-xs font-normal text-muted-foreground">
                {verifiedDetails.length}/3 verified
              </span>
            </summary>
            <div className="disclosure-body">
              <div className="flex items-center justify-between">
                <h2 className="text-base">Three-point review</h2>
                <Link
                  href={`/dashboard/research/${id}`}
                  className="text-xs text-primary underline"
                >
                  Edit review
                </Link>
              </div>
              <p className="my-4 text-xs text-muted-foreground">
                {review.approved_at
                  ? "Manually approved review version"
                  : "Awaiting manual approval · version"}{" "}
                {review.revision}
              </p>
              <div className="space-y-5">
                {PILLARS.map((pillar) => {
                  const p = points.find((point) => point.pillar === pillar)!;
                  return (
                    <section key={p.id} className="border-t border-border pt-4">
                      <h3 className="text-sm font-medium">{pillar}</h3>
                      <Badge className="mt-2">
                        {p.verification_status} · {p.confidence} confidence
                      </Badge>
                      <p className="mt-3 whitespace-pre-wrap text-xs leading-6">
                        {p.observation ||
                          "No observation recorded. Research required."}
                      </p>
                      <p className="mt-2 whitespace-pre-wrap text-xs leading-6 text-muted-foreground">
                        Recommendation:{" "}
                        {p.recommendation || "Not yet supported by research."}
                      </p>
                      {p.source_url && (
                        <a
                          href={p.source_url}
                          rel="noopener noreferrer"
                          target="_blank"
                          className="mt-3 block break-all text-xs text-primary underline"
                        >
                          {p.source_url}
                        </a>
                      )}
                      <p className="mt-2 text-[10px] text-muted-foreground">
                        Last researched:{" "}
                        {p.last_researched_date ?? "Not researched"}
                      </p>
                    </section>
                  );
                })}
              </div>
              <div className="mt-5 border-t border-border pt-4">
                <h3 className="text-xs text-muted-foreground">
                  Suggested service offer
                </h3>
                <p className="mt-2 text-sm">
                  {review.suggested_offer ||
                    "Research and scope discussion required."}
                </p>
                <p className="mt-2 text-[10px] text-muted-foreground">
                  A suggestion is not a confirmed budget or signed scope.
                </p>
              </div>
            </div>
          </details>
        </div>
        <Card id="outreach-draft" className="min-w-0 p-5 sm:p-7">
          <OutreachDraftForm
            key={id}
            draft={draft}
            followUp={lead.next_follow_up}
            businessName={lead.business.name}
            verifiedDetails={verifiedDetails}
          />
        </Card>
        <Card className="p-5">
          {role === "owner" && (
            <details className="workspace-disclosure mt-6" open>
              <summary>
                Delivery review{" "}
                <span className="mr-auto text-xs font-normal text-muted-foreground">
                  {canSend
                    ? "Ready for exact approval"
                    : `${blockers.length} requirements left`}
                </span>
              </summary>
              <div id="delivery-approval" className="disclosure-body space-y-4">
                <h2 className="text-lg">Send a separately approved email</h2>
                <p className="text-xs leading-6 text-muted-foreground">
                  Save your draft before approval. This approval uses the saved
                  version shown below. Google sending permission, enabled
                  controls, sender identity, a public recipient and an approved
                  sourced review are required. Up to 25 attempts per day,
                  subject to workspace limits. Replies and opt-outs currently
                  need manual logging.
                </p>
                {blockers.length > 0 ? (
                  <div
                    id="email-send-blockers"
                    className="space-y-3 rounded border border-primary/30 p-4"
                  >
                    <h3 className="text-sm font-medium">
                      Why email approval is locked
                    </h3>
                    <ul className="list-disc space-y-3 pl-5 text-xs leading-6">
                      {blockers.map((blocker) => (
                        <li key={blocker.code} className="break-words">
                          {blocker.message}{" "}
                          <Link
                            href={blocker.href}
                            className="text-primary underline"
                          >
                            {blocker.action}
                          </Link>
                        </li>
                      ))}
                    </ul>
                    <p className="text-xs text-muted-foreground">
                      After saving changes, return here and reload. The approval
                      checkbox unlocks when every item above is complete.
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-primary">
                    Ready for your exact-message approval. Sending will recheck
                    the current review, suppression list and daily limit.
                  </p>
                )}
                {approvedBody && lead.business.email ? (
                  <SendEmailForm
                    leadId={id}
                    draftAt={result.data.updated_at}
                    requestKey={randomUUID()}
                    recipient={lead.business.email}
                    body={approvedBody}
                    bodySnapshot={encodeApprovalBody(approvedBody)}
                    senderEmail={google?.sender_email ?? ""}
                    enabled={canSend}
                  />
                ) : (
                  <div>
                    <button
                      type="button"
                      className="rounded-xl p-3"
                      aria-describedby="email-send-blockers"
                      disabled
                    >
                      Approve and send this email
                    </button>
                    <p className="text-xs text-muted-foreground">
                      Save a draft, public contact email and sender/postal
                      details to prepare an approval.
                    </p>
                  </div>
                )}
                <Link
                  href="/dashboard/connections"
                  className="inline-block text-sm text-primary underline"
                >
                  Google connection and delivery history
                </Link>
              </div>
            </details>
          )}
          <details className="workspace-disclosure mt-4">
            <summary>
              Log contact &amp; history{" "}
              <span className="mr-auto text-xs font-normal text-muted-foreground">
                {events.data.length} recent events
              </span>
            </summary>
            <div className="disclosure-body">
              <h2 className="mb-4 text-lg">Actual contact history</h2>
              <p className="mb-4 text-xs leading-6 text-muted-foreground">
                Manually record conversations that took place outside this
                application. Drafts do not count as outreach. Replies stop
                follow-up preparation; opt-outs persist on the suppression list.
              </p>
              <ContactEventForm lead={id} />
              <ul className="mt-5 space-y-4">
                {events.data.map((e) => (
                  <li
                    key={e.id}
                    className="border-t border-border pt-3 text-xs"
                  >
                    <p>
                      {e.kind.replaceAll("_", " ")} /{" "}
                      {e.occurred_at.slice(0, 10)} / manually logged
                    </p>
                    <p className="mt-2 whitespace-pre-wrap break-words text-muted-foreground">
                      {e.note}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </details>
        </Card>
      </Sequence>
    </>
  );
}
