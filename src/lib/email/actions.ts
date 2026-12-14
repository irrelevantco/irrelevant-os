import "server-only";
import { z } from "zod";
import { appOrigin } from "../acquisition/origin";
import { readDispatchJSON } from "../acquisition/dispatch-http";
import {
  googleStatus,
  accessToken,
  credentialKeyId,
} from "../acquisition/google";
import {
  gmailSend,
  GoogleRequestError,
  verifyGoogleAccount,
} from "../acquisition/google-http";
import { requireContext } from "../context";
import type { Json } from "../supabase/database.types";
import { syncMail } from "./gmail-reply-sync";
import { replyHash } from "./approval";
import {
  available,
  booking,
  cancelled,
  createEvent,
  findEvent,
} from "../calendar/visits";
import { territory } from "../calendar/corry-slots";
const headers = { "Cache-Control": "private, no-store" };
class Conflict extends Error {}
export function action(op: string) {
  return async (
    request: Request,
    context: { params: Promise<Record<string, string>> },
  ) => {
    if (request.headers.get("origin") !== appOrigin(request))
      return new Response(null, { status: 403 });
    try {
      const {
        db,
        organization: { id: org },
        user,
        role,
      } = await requireContext();
      if (role !== "owner") return new Response(null, { status: 403 });
      const { threadId: id, leadId } = await context.params;
      const v = z
        .object({
          org: z.uuid(),
          lead: z.uuid().optional(),
          message: z.string().nullable().optional(),
          choice: z
            .enum(["interested", "not_now", "wrong_contact", "no_thanks"])
            .optional(),
          date: z.iso.date().optional(),
          body: z.string().min(1).max(14000).optional(),
          subject: z
            .string()
            .trim()
            .min(1)
            .max(160)
            .regex(/^[^\r\n]+$/)
            .optional(),
          hash: z.string().optional(),
          approved: z.boolean().optional(),
          page: z.string().max(1000).optional(),
          offset: z.number().int().min(0).max(100000).default(0),
          start: z.iso.datetime().optional(),
          booking: z.uuid().optional(),
          check_cancelled: z.boolean().optional(),
          thread: z.uuid().optional(),
          source: z.enum(["manual", "email", "phone"]).optional(),
          location: z.string().trim().min(2).max(300).optional(),
        })
        .strict()
        .parse(await readDispatchJSON(request));
      if (org !== v.org)
        throw new Conflict("Workspace changed. Reload before continuing.");
      const ok = (value: unknown) => Response.json(value, { headers });
      async function rpc(p: Json) {
        const r = await db.rpc("reply_control", { org, p });
        if (r.error)
          throw new Conflict(
            /^(Blocked recipient|Sending disabled|Limit or unresolved send|Choose a future date|Active visit)/.test(
              r.error.message,
            )
              ? r.error.message
              : "State changed or already processed. Refresh before continuing.",
          );
        return r.data;
      }
      if (op === "phone") return ok(await rpc({ op, lead: leadId }));
      if (op === "attach" || op === "disposition")
        return ok(
          await rpc({
            op,
            id,
            message: v.message,
            lead: v.lead,
            choice: v.choice,
            date: v.date,
          }),
        );
      const token = await accessToken(db, org, user.id),
        status = await googleStatus(db, org);
      if (
        !status.sender_email ||
        (await verifyGoogleAccount(token)) !== status.sender_email
      )
        throw new Conflict("Verify the connected Google mailbox.");
      if (op === "sync") {
        if (!status.has_reply_scope)
          throw new Conflict("Reconnect Gmail with read access.");
        const logs = await db
          .from("outreach_logs")
          .select("thread_id")
          .eq("organization_id", org)
          .eq("status", "sent")
          .not("thread_id", "is", null)
          .order("created_at", { ascending: false })
          .range(v.offset, v.offset + 10)
          .throwOnError();
        const tracked = logs.data.slice(0, 10).map((x) => x.thread_id!);
        const result = await syncMail(
          token,
          tracked,
          (m) => rpc({ op, ...m }),
          v.page,
        );
        return ok({
          ...result,
          offset: v.offset + 10,
          more: !!result.next || logs.data.length > 10,
        });
      }
      if (op === "send") {
        const { data: t } = await db
          .from("lead_reply_threads")
          .select("*")
          .eq("organization_id", org)
          .eq("id", id)
          .single()
          .throwOnError();
        if (
          !t.lead_id ||
          !t.gmail_thread_id ||
          !t.rfc_id ||
          t.latest_gmail_message_id !== v.message ||
          !v.body?.trim() ||
          !v.subject ||
          status.state !== "connected" ||
          !status.has_reply_scope
        )
          throw new Conflict(
            "Verify sender and refresh the reply. A valid Message-ID is required.",
          );
        const address = z.email().parse(t.sender_email),
          hash = replyHash({
            organization_id: org,
            lead_id: t.lead_id,
            thread_id: t.gmail_thread_id,
            sender_email: status.sender_email,
            to_email: address,
            subject: v.subject,
            body: v.body,
          });
        if (!v.approved || v.hash !== hash)
          throw new Conflict("Approval changed. Review the exact reply again.");
        const attempt = await rpc({
          op: "claim",
          id,
          message: v.message,
          hash,
          key: credentialKeyId(),
          runtime: status.runtime,
          address,
          sender: status.sender_email,
          body: v.body,
          subject: v.subject,
        });
        let result = "unknown_outcome",
          provider;
        try {
          provider = (
            await gmailSend(token, {
              recipient: address,
              subject: v.subject,
              body: v.body,
              thread_id: t.gmail_thread_id,
              rfc_message_id: t.rfc_id,
            })
          ).id;
          result = "sent";
        } catch (e) {
          if (
            e instanceof GoogleRequestError &&
            e.status >= 400 &&
            e.status < 500 &&
            e.status !== 408
          )
            result = "failed";
        }
        await rpc({
          op: "finish",
          lead: t.lead_id,
          attempt,
          result,
          provider,
          latest: v.message,
        });
        if (result !== "sent")
          throw new Conflict(
            result === "failed"
              ? "Google declined the reply."
              : "Outcome unknown. Check Sent before taking any further action.",
          );
        return ok({ result });
      }
      if (!status.has_calendar_scope)
        throw new Conflict("Connect Calendar event access in Connections.");
      if (!v.lead) throw Error();
      const { data: l } = await db
        .from("leads")
        .select("businesses(name,location)")
        .eq("organization_id", org)
        .eq("id", v.lead)
        .is("deleted_at", null)
        .single()
        .throwOnError();
      const location = v.location || l.businesses.location || "";
      if (op === "slots") {
        if (!territory.test(location))
          throw new Conflict("Enter a supported city near Corry, PA.");
        const open = await available(token);
        return ok({ slots: open.slice(0, 3), open });
      }
      if (!v.approved) throw Error();
      let b;
      if (v.booking) {
        b = booking.parse(
          (
            await db
              .from("lead_bookings")
              .select("*")
              .eq("organization_id", org)
              .eq("created_by", user.id)
              .eq("lead_id", v.lead)
              .eq("id", v.booking)
              .single()
              .throwOnError()
          ).data,
        );
        if (v.check_cancelled) {
          if (b.status !== "confirmed" || !(await cancelled(token, b)))
            throw new Conflict(
              "Cancel the event in Google Calendar first. The booking is still active.",
            );
          return ok(
            await rpc({ op: "cancelled", booking: b.id, lead: v.lead }),
          );
        }
        if (!["unknown_outcome", "pending"].includes(b.status)) throw Error();
        const event = await findEvent(token, b);
        if (event)
          return ok(
            await rpc({
              op: "book",
              booking: b.id,
              lead: v.lead,
              result: "confirmed",
              event,
            }),
          );
      } else {
        if (v.thread) {
          const match = await db
            .from("lead_reply_threads")
            .select("id")
            .eq("organization_id", org)
            .eq("id", v.thread)
            .eq("lead_id", v.lead)
            .eq("channel", "email")
            .single();
          if (!match.data)
            throw new Conflict("Thread does not belong to this lead.");
        }
        if (
          !v.start ||
          !v.source ||
          !territory.test(location) ||
          (v.source === "email") !== !!v.thread
        )
          throw new Conflict(
            "Choose a visit and enter an address in the Corry service area.",
          );
        if (!(await available(token)).includes(v.start))
          throw new Conflict("Slot unavailable. Refresh visit options.");
        b = booking.parse(
          await rpc({
            op: "reserve",
            lead: v.lead,
            id: v.thread,
            message: v.message,
            start: v.start,
            source: v.source,
            location,
            summary: "Spotlight visit • " + l.businesses.name,
          }),
        );
      }
      if (b.lead_id !== v.lead) throw Error();
      if (
        v.booking &&
        !(await available(token)).includes(new Date(b.starts_at).toISOString())
      )
        throw new Conflict(
          "Calendar conflict. Check the existing event before retrying.",
        );
      let event;
      try {
        event = await createEvent(token, b);
      } catch {
        await rpc({
          op: "book",
          booking: b.id,
          lead: v.lead,
          result: "unknown_outcome",
        });
        throw new Conflict(
          "Calendar outcome unknown. Use Check Calendar before retrying.",
        );
      }
      return ok(
        await rpc({
          op: "book",
          booking: b.id,
          lead: v.lead,
          result: "confirmed",
          event,
        }),
      );
    } catch (e) {
      return Response.json(
        {
          error:
            e instanceof Conflict
              ? e.message
              : "Could not confirm this action. Refresh and check Google access and history. No automatic retry.",
        },
        { status: 409, headers },
      );
    }
  };
}
