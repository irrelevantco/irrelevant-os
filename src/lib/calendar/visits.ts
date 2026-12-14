import { z } from "zod";
import { googleJson } from "../acquisition/google-http";
import { slots, ZONE } from "./corry-slots";
const api = "https://www.googleapis.com/calendar/v3/";
const events = api + "calendars/primary/events";
function request(token: string, data?: unknown) {
  return {
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    ...(data ? { method: "POST", body: JSON.stringify(data) } : {}),
  };
}
export async function available(token: string, now = new Date()) {
  const response = await googleJson(
    api + "freeBusy",
    request(token, {
      timeMin: now.toISOString(),
      timeMax: new Date(+now + 15 * 86400000).toISOString(),
      timeZone: ZONE,
      items: [{ id: "primary" }],
    }),
  );
  const { busy } = z
    .object({
      calendars: z.object({
        primary: z.object({
          errors: z.array(z.unknown()).max(0).optional(),
          busy: z.array(
            z.object({
              start: z.iso.datetime({ offset: true }),
              end: z.iso.datetime({ offset: true }),
            }),
          ),
        }),
      }),
    })
    .parse(response).calendars.primary;
  return slots(busy, now, 500);
}
export const booking = z.object({
  id: z.uuid(),
  lead_id: z.uuid(),
  starts_at: z.string(),
  ends_at: z.string(),
  event_summary: z.string(),
  location_text: z.string(),
  status: z.string(),
  google_event_id: z.string().nullable().optional(),
});
type Booking = z.infer<typeof booking>;
export async function findEvent(token: string, b: Booking) {
  const q = new URLSearchParams({
    timeMin: new Date(b.starts_at).toISOString(),
    timeMax: new Date(b.ends_at).toISOString(),
    singleEvents: "true",
    privateExtendedProperty: "irrelevant_booking_id=" + b.id,
  });
  for (const strict of [true, false]) {
    if (!strict) q.delete("privateExtendedProperty");
    const data = z
      .object({
        items: z.array(
          z.object({
            id: z.string(),
            summary: z.string().optional(),
            start: z.object({ dateTime: z.string().optional() }).optional(),
          }),
        ),
        nextPageToken: z.string().optional(),
      })
      .parse(await googleJson(events + "?" + q, request(token)));
    if (data.nextPageToken) throw Error();
    const hit = data.items.find(
      (e) =>
        e.summary === b.event_summary &&
        Date.parse(e.start?.dateTime || "") === Date.parse(b.starts_at),
    );
    if (hit) return hit.id;
    if (strict && data.items.length) throw Error();
  }
  return null;
}
export async function createEvent(token: string, b: Booking) {
  return z.object({ id: z.string().min(1) }).parse(
    await googleJson(
      events + "?sendUpdates=none",
      request(token, {
        id: b.id.replaceAll("-", ""),
        summary: b.event_summary,
        location: b.location_text,
        start: { dateTime: b.starts_at, timeZone: ZONE },
        end: { dateTime: b.ends_at, timeZone: ZONE },
        extendedProperties: { private: { irrelevant_booking_id: b.id } },
        reminders: {
          useDefault: false,
          overrides: [{ method: "popup", minutes: 60 }],
        },
      }),
    ),
  ).id;
}

export async function cancelled(token: string, b: Booking) {
  if (!b.google_event_id) return false;
  const event = z
    .object({ status: z.string() })
    .parse(
      await googleJson(
        events + "/" + encodeURIComponent(b.google_event_id),
        request(token),
      ),
    );
  return event.status === "cancelled";
}
