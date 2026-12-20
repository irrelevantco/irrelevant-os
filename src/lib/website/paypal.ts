import { z } from "zod";
import { previewDB, bodyOf } from "@/lib/website/preview";
const sandbox = "https://api-m.sandbox.paypal.com";
const eventSchema = z.object({
  id: z.string().min(1).max(128),
  event_type: z.string().min(1).max(128),
});
export async function paypal(
  request: Request,
  db: ReturnType<typeof previewDB>,
) {
  const {
    PAYPAL_SANDBOX_ID: id,
    PAYPAL_SANDBOX_SECRET: secret,
    PAYPAL_SANDBOX_WEBHOOK_ID: webhook_id,
  } = process.env;
  const end = (status: number) => new Response(null, { status });
  if (!db || !id || !secret || !webhook_id) return end(404);
  const original = await bodyOf(request, 262144);
  const event = eventSchema.safeParse(original);
  const read = (name: string) => request.headers.get("paypal-" + name);
  const cert_url = read("cert-url"),
    auth_algo = read("auth-algo"),
    transmission_id = read("transmission-id"),
    transmission_sig = read("transmission-sig"),
    transmission_time = read("transmission-time");
  if (
    !event.success ||
    !cert_url ||
    !/^https:\/\/api(?:-m)?\.sandbox\.paypal\.com\/v1\/notifications\/certs\/[a-z0-9-]+$/i.test(
      cert_url,
    ) ||
    !auth_algo ||
    !transmission_id ||
    !transmission_sig ||
    !transmission_time
  )
    return end(400);
  try {
    const token = await fetch(sandbox + "/v1/oauth2/token", {
      method: "POST",
      redirect: "error",
      headers: {
        Authorization:
          "Basic " + Buffer.from(id + ":" + secret).toString("base64"),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
      signal: AbortSignal.timeout(6000),
    });
    if (!token.ok) return end(503);
    const access = z
      .string()
      .min(1)
      .parse((await token.json()).access_token);
    const check = await fetch(
      sandbox + "/v1/notifications/verify-webhook-signature",
      {
        method: "POST",
        redirect: "error",
        headers: {
          Authorization: "Bearer " + access,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          auth_algo,
          cert_url,
          transmission_id,
          transmission_sig,
          transmission_time,
          webhook_id,
          webhook_event: original,
        }),
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!check.ok) return end(503);
    if ((await check.json()).verification_status !== "SUCCESS") return end(403);
    const { error } = await db.rpc("website_paypal_event", {
      event_id: event.data.id,
      event_kind: event.data.event_type,
    });
    return end(error ? 503 : 204);
  } catch {
    return end(503);
  }
}
