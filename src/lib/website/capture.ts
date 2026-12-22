import { transactionalEmail } from "./transactional-email";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { z } from "zod";
import { intake, demoUpdate, fees, filmAddon } from "@/lib/website/intake";
import { bodyOf, type previewDB } from "@/lib/website/preview";
function cors(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin || origin === "null" || origin !== process.env.WEBSITE_ORIGIN)
    return null;
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Idempotency-Key",
    "Cache-Control": "no-store",
    Vary: "Origin",
  };
}
export function OPTIONS(req: Request) {
  const headers = cors(req);
  return new Response(
    null,
    headers ? { status: 204, headers } : { status: 403 },
  );
}
export async function capture(req: Request, db: ReturnType<typeof previewDB>) {
  const headers = cors(req);
  if (!headers) return new Response(null, { status: 403 });
  const reply = (status: number, id?: string) =>
    Response.json(id ? { id } : { error: "Request unavailable" }, {
      headers,
      status,
    });
  const salt = process.env.WEBSITE_RATE_SECRET,
    mail = process.env.RESEND_API_KEY,
    to = process.env.WEBSITE_NOTIFY_TO,
    from = process.env.WEBSITE_MAIL_FROM;
  if (!db || !salt || !mail || !to || !from) return reply(503);
  const key = z.uuid().safeParse(req.headers.get("idempotency-key"));
  const body = await bodyOf(req, 16384);
  const update = demoUpdate.safeParse(body);
  if (key.success && update.success) {
    // The high-entropy claim key stays in page memory and is never emailed.
    const { data, error } = await db.rpc("website_demo_update", {
      claim_key: key.data,
      setup: update.data.profile,
      rank: update.data.profile.stage === "ranked",
    });
    if (error || typeof data !== "string") return reply(error ? 503 : 409);
    if (update.data.profile.stage === "ranked") {
      if (!Object.hasOwn(fees, data)) return reply(409);
      return Response.json({ tier: data, fees, filmAddon }, { headers });
    }
    return data ? reply(200, data) : reply(409);
  }
  const result = intake.safeParse(body);
  if (!key.success || !result.success) return reply(400);
  const ip = req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  const digest = (s: string) =>
    createHmac("sha256", salt).update(s).digest("hex");
  const record = result.data;
  try {
    const { data, error } = await db.rpc("website_capture", {
      request_id: key.data,
      source_hash: digest(ip && isIP(ip) ? ip : "unknown"),
      submission: record,
    });
    if (error || !data || typeof data === "string") return reply(503);
    if (data?.limited) return reply(429);
    if (data?.conflict) return reply(409);
    const id = z.uuid().parse(data.id);
    if (!data.notified) {
      const sent = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + mail,
          "Content-Type": "application/json",
          "Idempotency-Key": "website-" + id,
        },
        body: JSON.stringify({
          from,
          to: [to],
          subject: "Website request · " + record.claim,
          ...transactionalEmail([
            record.claim,
            record.name + " · " + record.contact,
            [record.business, record.town].filter(Boolean).join(" · "),
            "Preferred time — " + (record.preferred || "To arrange"),
            "Selected work — " + record.answers.structure.join(", "),
            record.notes,
            "Request reference — " + id,
          ]),
        }),
        signal: AbortSignal.timeout(7500),
      });
      if (!sent.ok) return reply(503);
      const ack = await db.rpc("website_notified", { capture_id: id });
      if (ack.error) return reply(503);
    }
    return reply(200, id);
  } catch {
    return reply(503);
  }
}
