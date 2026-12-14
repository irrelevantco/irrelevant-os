"use client";
import { useStudioNotice } from "@/components/studio/motion/provider";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { later, visitLabel } from "@/lib/calendar/corry-slots";
import { newYorkDay } from "@/lib/playbook/contracts";
import type { Database } from "@/lib/supabase/database.types";
import { ReplyComposerCard } from "./ReplyComposerCard";
function useAction(org: string) {
  const toast = useStudioNotice();
  const router = useRouter(),
    [busy, setBusy] = useState(false),
    [message, set] = useState("");
  async function run(path: string, values: object, success: string) {
    setBusy(true);
    set("Working…");
    try {
      const r = await fetch("/api/" + path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ org, ...values }),
      });
      const data = await r.json();
      if (!r.ok) {
        set(data.error || "Action unavailable.");
        router.refresh();
        return;
      }
      if (path.endsWith("/disposition") || path === "bookings/confirm")
        toast("✓ " + success);
      set(
        path === "replies/sync"
          ? data.changed + " updated · " + data.errors + " could not be checked"
          : success,
      );
      router.refresh();
      return data;
    } catch {
      set("Connection interrupted. Check history before trying again.");
    } finally {
      setBusy(false);
    }
  }
  return { busy, message, run };
}
export function Retry({
  org,
  lead,
  booking,
  checkCancelled = false,
}: {
  org: string;
  lead: string;
  booking: string;
  checkCancelled?: boolean;
}) {
  const { run, busy, message } = useAction(org);
  return (
    <>
      <button
        disabled={busy}
        onClick={() =>
          run(
            "bookings/confirm",
            { lead, booking, approved: true, check_cancelled: checkCancelled },
            checkCancelled ? "Cancellation verified" : "Visit confirmed",
          )
        }
      >
        {checkCancelled
          ? "Verify cancellation in Calendar"
          : "Check Calendar & retry if missing"}
      </button>
      <p role="status">{message}</p>
    </>
  );
}
type Props = {
  org: string;
  sender: string | null;
  lead: {
    id: string;
    warm_status: string | null;
    businesses: { name: string; location: string | null; email: string | null };
  } | null;
  thread: Database["public"]["Tables"]["lead_reply_threads"]["Row"] | null;
  points: { observation: string; verification_status: string }[];
  choices: {
    id: string;
    businesses: { name: string; location: string | null };
  }[];
  inbox: boolean;
};
export function ReplyInboxView({
  org,
  sender,
  lead,
  thread: t,
  points,
  choices,
  inbox,
}: Props) {
  const { run, busy, message } = useAction(org),
    [date, setDate] = useState(later(newYorkDay(), 30)),
    [location, setLocation] = useState(lead?.businesses.location || ""),
    [slots, setSlots] = useState<string[]>([]),
    [open, setOpen] = useState<string[]>([]),
    [slot, setSlot] = useState(""),
    [page, setPage] = useState<{ page: string; offset: number }>(),
    [sent, setSent] = useState(false);
  const msg = t?.latest_gmail_message_id,
    path = "replies/" + t?.id + "/";
  const verified = points
    .filter((x) => x.verification_status === "verified" && x.observation)
    .map((x) => x.observation);
  const [source, setSource] = useState(t ? "email" : "phone");
  return (
    <fieldset disabled={busy} id="visit">
      {inbox && (
        <>
          <button
            className="primary"
            onClick={async () => {
              const data = await run("replies/sync", page || {}, "");
              if (data)
                setPage(
                  data.more
                    ? { page: data.next || "-", offset: data.offset }
                    : undefined,
                );
            }}
          >
            {page ? "Check next page" : "Check Replies"}
          </button>
          <p>
            Checks tracked conversations and Spotlight inbox threads. Use a
            dedicated workspace mailbox.
          </p>
        </>
      )}
      {message && (
        <p
          key={message}
          className={
            /recorded$|^Visit booked$/.test(message)
              ? "success-badge"
              : undefined
          }
          role="status"
        >
          {message}
        </p>
      )}
      {t && (
        <>
          <h2>{t.subject}</h2>
          <p>
            {t.sender_email} · {visitLabel(t.received_at)}
          </p>
          <blockquote>{t.body_plain || "No readable text"}</blockquote>
        </>
      )}
      {t?.classification === "unmatched" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(
              path + "attach",
              { lead: new FormData(e.currentTarget).get("lead"), message: msg },
              "Attached",
            );
          }}
        >
          <label>
            Choose the matching business
            <select name="lead" required defaultValue="">
              <option value="">Select a lead</option>
              {choices.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.businesses.name} · {c.businesses.location}
                </option>
              ))}
            </select>
          </label>
          <button>Attach to lead</button>
        </form>
      )}
      {lead && (
        <>
          <h2>{lead.businesses.name}</h2>
          <p>
            {lead.businesses.email} · {lead.warm_status?.replaceAll("_", " ")}
          </p>
          {!t && (
            <button
              onClick={() =>
                run(
                  "leads/" + lead.id + "/mark-replied",
                  {},
                  "Phone reply recorded",
                )
              }
            >
              Mark replied by phone
            </button>
          )}
          <h2>Site audit</h2>
          {points.map((pt, i) => (
            <p key={i}>
              {i + 1}. {pt.observation || "Review needed"} ·{" "}
              {pt.verification_status}
            </p>
          ))}
          {!points.length && <p>No audit saved.</p>}
          {t && !t.reviewed_at && (
            <>
              <label>
                Follow up if not now
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
              <nav>
                {Object.entries({
                  interested: "Interested",
                  not_now: "Not now",
                  no_thanks: "No thanks",
                  wrong_contact: "Wrong contact",
                }).map(([choice, label]) => (
                  <button
                    key={choice}
                    onClick={() =>
                      run(
                        path + "disposition",
                        {
                          choice,
                          message: msg,
                          ...(choice === "not_now" ? { date } : {}),
                        },
                        label + " recorded",
                      )
                    }
                  >
                    {label}
                  </button>
                ))}
              </nav>
            </>
          )}
          {lead.warm_status !== "closed" && lead.warm_status !== "booked" && (
            <>
              <h2>Spotlight visit · 15 minutes</h2>
              <label>
                Visit address and city
                <input
                  value={location}
                  onChange={(e) => {
                    setLocation(e.target.value);
                    setSlot("");
                    setSlots([]);
                  }}
                />
              </label>
              <button
                onClick={async () => {
                  setSlot("");
                  const data = await run(
                    "calendar/slots",
                    { lead: lead.id, location },
                    "Calendar checked for the next 14 days.",
                  );
                  setSlots(data?.slots || []);
                  setOpen(data?.open || []);
                }}
              >
                Find visit slots
              </button>
              {slots.length > 0 && (
                <>
                  <p>Only confirm a time the prospect agreed to.</p>
                  {!t && (
                    <label>
                      How was this agreed?
                      <select
                        value={source}
                        onChange={(e) => setSource(e.target.value)}
                      >
                        <option value="phone">Phone</option>
                        <option value="manual">Manual</option>
                      </select>
                    </label>
                  )}
                  <nav>
                    {slots.map((s) => (
                      <button
                        aria-pressed={slot === s}
                        key={s}
                        onClick={() => setSlot(s)}
                      >
                        {visitLabel(s)}
                      </button>
                    ))}
                  </nav>
                  <label>
                    Or choose another available time
                    <select
                      value={slot}
                      onChange={(e) => setSlot(e.target.value)}
                    >
                      <option value="">Choose agreed time</option>
                      {open.map((s) => (
                        <option key={s} value={s}>
                          {visitLabel(s)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    disabled={!slot}
                    onClick={() =>
                      run(
                        "bookings/confirm",
                        {
                          source,
                          start: slot,
                          location,
                          lead: lead.id,
                          approved: true,
                          thread: t?.id,
                          message: msg,
                        },
                        "Visit booked",
                      )
                    }
                  >
                    Confirm agreed visit
                  </button>
                </>
              )}
            </>
          )}
          {t &&
            sender &&
            t.rfc_id &&
            t.gmail_thread_id &&
            !sent &&
            !["no_thanks", "wrong_contact"].includes(t.disposition || "") &&
            lead.warm_status !== "closed" && (
              <ReplyComposerCard
                slots={slots}
                initial={{
                  organization_id: org,
                  lead_id: lead.id,
                  thread_id: t.gmail_thread_id,
                  sender_email: sender,
                  to_email: t.sender_email,
                  subject: (/^re:/i.test(t.subject)
                    ? t.subject
                    : "Re: " + t.subject
                  ).slice(0, 160),
                  body: [
                    "Thanks for getting back to me!",
                    ...verified,
                    "Could we stop by for a free 15-minute Spotlight video?",
                  ].join("\n\n"),
                }}
                send={async (subject, body, hash) => {
                  if (
                    await run(
                      path + "send",
                      { subject, body, hash, approved: true, message: msg },
                      "Reply sent",
                    )
                  )
                    setSent(true);
                }}
              />
            )}
        </>
      )}
    </fieldset>
  );
}
