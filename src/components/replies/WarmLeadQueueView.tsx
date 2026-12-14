import Link from "next/link";
import { requireContext } from "@/lib/context";
import { visitLabel } from "@/lib/calendar/corry-slots";
import { Retry } from "./ReplyInboxView";
export async function WarmLeadQueueView() {
  const {
    db,
    organization: { id: org },
  } = await requireContext();
  const groups = await Promise.all(
    Object.entries({
      needs_reply: "Needs reply",
      waiting_on_prospect: "Waiting on prospect",
      not_now: "Not now",
    }).map(async ([key, label]) => {
      const rows = await db
        .from("leads")
        .select("id,follow_up_date,businesses(name)")
        .eq("organization_id", org)
        .eq("warm_status", key)
        .is("deleted_at", null)
        .order("follow_up_date", { ascending: true, nullsFirst: false })
        .limit(100)
        .throwOnError();
      return (
        <div key={key}>
          <h2>{label}</h2>
          {rows.data.map((l) => (
            <Link key={l.id} href={"?view=warm&lead=" + l.id + "#visit"}>
              {l.businesses.name} · {l.follow_up_date || "Unscheduled"}
            </Link>
          ))}
          {!rows.data.length && <p>Nothing here yet.</p>}
        </div>
      );
    }),
  );
  const { data } = await db
    .from("lead_bookings")
    .select("*")
    .eq("organization_id", org)
    .neq("status", "cancelled")
    .order("starts_at")
    .limit(200)
    .throwOnError();
  return (
    <>
      <div className="warm-grid">{groups}</div>
      <aside>
        <h2>Booked</h2>
        {data
          .filter((b) => b.status === "confirmed")
          .map((b) => (
            <div key={b.id}>
              {visitLabel(b.starts_at)} · {b.event_summary} · {b.location_text}
              <Retry org={org} lead={b.lead_id} booking={b.id} checkCancelled />
            </div>
          ))}
      </aside>
      {data
        .filter((b) => b.status !== "confirmed")
        .map((b) => (
          <aside key={b.id}>
            {visitLabel(b.starts_at)} · {b.event_summary} · Unconfirmed{" "}
            <Retry org={org} lead={b.lead_id} booking={b.id} />
          </aside>
        ))}
    </>
  );
}
