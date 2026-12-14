import { Recap } from "@/components/workspace/recap";
import Link from "next/link";
import { z } from "zod";
import { requireContext } from "@/lib/context";
import { googleStatus } from "@/lib/acquisition/google";
import { ReplyInboxView } from "@/components/replies/ReplyInboxView";
import { WarmLeadQueueView } from "@/components/replies/WarmLeadQueueView";
import "./replies.css";
export const metadata = { title: "Replies & Warm Leads" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const {
    db,
    organization: { id: org },
    role,
  } = await requireContext();
  if (role !== "owner") return <p>Only the workspace owner can review mail.</p>;
  const q = await searchParams,
    section = ["warm", "phone", "unmatched", "history"].includes(q.view)
      ? q.view
      : "inbox";
  const page = Math.max(0, Math.min(999, parseInt(q.page) || 0)),
    start = page * 20;
  const status = await googleStatus(db, org);
  const mail = ["unmatched", "history", "inbox"].includes(section);
  let filter = db
    .from("lead_reply_threads")
    .select("id,lead_id,sender_email,subject,snippet,received_at", {
      count: "exact",
    })
    .eq("organization_id", org)
    .eq("channel", "email")
    .eq("classification", section === "unmatched" ? "unmatched" : "genuine");
  if (section === "inbox") filter = filter.is("reviewed_at", null);
  const rows = mail
    ? await filter
        .order("received_at", { ascending: false })
        .range(start, start + 19)
        .throwOnError()
    : null;
  const selected = rows?.data.find((x) => x.id === q.thread) || rows?.data[0];
  const thread =
    section === "warm" && z.uuid().safeParse(q.lead).success
      ? (
          await db
            .from("lead_reply_threads")
            .select("*")
            .eq("organization_id", org)
            .eq("lead_id", q.lead)
            .eq("channel", "email")
            .eq("classification", "genuine")
            .order("received_at", { ascending: false })
            .limit(1)
            .maybeSingle()
            .throwOnError()
        ).data
      : selected
        ? (
            await db
              .from("lead_reply_threads")
              .select("*")
              .eq("organization_id", org)
              .eq("id", selected.id)
              .single()
              .throwOnError()
          ).data
        : null;
  const leadId =
    thread?.lead_id ||
    (!mail && z.uuid().safeParse(q.lead).success ? q.lead : null);
  const lead = leadId
    ? (
        await db
          .from("leads")
          .select("id,warm_status,businesses(name,location,email)")
          .eq("organization_id", org)
          .eq("id", leadId)
          .is("deleted_at", null)
          .maybeSingle()
          .throwOnError()
      ).data
    : null;
  const search = String(q.q || "")
    .trim()
    .replace(/[%_]/g, "")
    .slice(0, 80);
  const choices =
    section === "phone" || section === "unmatched"
      ? (
          await db
            .from("leads")
            .select("id,businesses!inner(name,location)")
            .eq("organization_id", org)
            .is("deleted_at", null)
            .ilike("businesses.name", "%" + search + "%")
            .limit(25)
            .throwOnError()
        ).data
      : [];
  const review = lead
    ? (
        await db
          .from("growth_reviews")
          .select("id")
          .eq("organization_id", org)
          .eq("lead_id", lead.id)
          .maybeSingle()
          .throwOnError()
      ).data
    : null;
  const points = review
    ? (
        await db
          .from("growth_review_points")
          .select("observation,verification_status")
          .eq("organization_id", org)
          .eq("review_id", review.id)
          .limit(3)
          .throwOnError()
      ).data
    : [];
  const history = lead
    ? (
        await db
          .from("contact_events")
          .select("kind,note,occurred_at")
          .eq("organization_id", org)
          .eq("lead_id", lead.id)
          .order("occurred_at", { ascending: false })
          .limit(8)
          .throwOnError()
      ).data
    : [];
  const notes = lead
    ? (
        await db
          .from("lead_notes")
          .select("body,created_at")
          .eq("organization_id", org)
          .eq("lead_id", lead.id)
          .order("created_at", { ascending: false })
          .limit(5)
          .throwOnError()
      ).data
    : [];
  const pending = lead
    ? (
        await db
          .from("lead_bookings")
          .select("id,starts_at")
          .eq("organization_id", org)
          .eq("lead_id", lead.id)
          .in("status", ["pending", "unknown_outcome"])
          .maybeSingle()
          .throwOnError()
      ).data
    : null;
  return (
    <div className="walkthrough">
      <header className="walkthrough-heading">
        <p className="eyebrow">Mail &amp; bookings</p>
        <h1>Replies &amp; Warm Leads</h1>
      </header>
      <Recap
        mode="replies"
        chapters={[
          {
            key: "inbox",
            label: "Inbox",
            detail: "New replies awaiting review",
            action: "Review inbox",
          },
          {
            key: "unmatched",
            label: "Unmatched",
            detail: "Match senders to businesses",
            action: "Match replies",
          },
          {
            key: "warm",
            label: "Warm leads",
            detail: "Plan your next conversation",
            action: "Open warm leads",
          },
          {
            key: "phone",
            label: "Phone",
            detail: "Record a reply from a call",
            action: "Find a business",
          },
          {
            key: "history",
            label: "All replies",
            detail: "Browse your reply history",
            action: "View history",
          },
        ].map((c) => ({
          ...c,
          count: c.key === section ? rows?.count : null,
          href: "#reply-work",
        }))}
      />
      <section className="reply-space">
        {(!status.has_reply_scope ||
          !status.has_calendar_scope ||
          status.state !== "connected") && (
          <aside>
            Connect or verify{" "}
            {!status.has_reply_scope ? "Gmail read access · " : ""}
            {!status.has_calendar_scope ? "Calendar events · " : ""}for replies
            and visits.{" "}
            <Link href="/dashboard/connections">Google connections →</Link>
          </aside>
        )}
        <div id="reply-work" tabIndex={-1}>
          {section === "warm" && <WarmLeadQueueView />}
          {(section === "phone" || section === "unmatched") && (
            <form>
              <input type="hidden" name="view" value={section} />
              {selected && (
                <>
                  <input type="hidden" name="thread" value={selected.id} />
                  <input type="hidden" name="page" value={page} />
                </>
              )}
              <label>
                Find a business
                <input
                  name="q"
                  defaultValue={search}
                  placeholder="Business name"
                />
              </label>
              <button>Search</button>
            </form>
          )}
          {section === "phone" && (
            <nav>
              {choices.map((c) => (
                <Link key={c.id} href={"?view=phone&lead=" + c.id}>
                  {c.businesses.name} · {c.businesses.location}
                </Link>
              ))}
            </nav>
          )}
          <div className={mail ? "reply-grid" : ""}>
            {rows && (
              <div>
                <h2>{rows.count} conversations</h2>
                {rows.data.map((r) => (
                  <Link
                    key={r.id}
                    aria-current={selected?.id === r.id ? "page" : undefined}
                    href={
                      "?view=" + section + "&page=" + page + "&thread=" + r.id
                    }
                  >
                    <strong>{r.sender_email}</strong>
                    {r.subject || r.snippet}
                  </Link>
                ))}
                <nav>
                  {page > 0 && (
                    <Link href={"?view=" + section + "&page=" + (page - 1)}>
                      Previous
                    </Link>
                  )}
                  {(rows.count || 0) > start + 20 && (
                    <Link href={"?view=" + section + "&page=" + (page + 1)}>
                      Next
                    </Link>
                  )}
                </nav>
              </div>
            )}
            <article key={section + selected?.id}>
              <ReplyInboxView
                key={[
                  org,
                  section,
                  lead?.id,
                  thread?.latest_gmail_message_id,
                  thread?.id,
                ].join(":")}
                org={org}
                sender={status.sender_email}
                lead={lead}
                thread={thread}
                choices={choices}
                inbox={section === "inbox"}
                points={points}
              />
              {lead && (
                <>
                  <h2>Contact history</h2>
                  {history.map((h, i) => (
                    <p key={i}>
                      {h.occurred_at.slice(0, 10)} · {h.kind} · {h.note}
                    </p>
                  ))}
                  {notes.map((n, i) => (
                    <p key={i}>
                      {n.created_at.slice(0, 10)} · {n.body}
                    </p>
                  ))}
                  {!history.length && !notes.length && (
                    <p>No prior notes or calls.</p>
                  )}
                </>
              )}
              {pending && (
                <p>
                  Calendar reconciliation needed. Open Warm leads to check this
                  visit.
                </p>
              )}
            </article>
          </div>
        </div>
      </section>
    </div>
  );
}
