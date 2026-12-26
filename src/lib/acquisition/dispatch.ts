import { resolvedText, placeholderError } from "./draft-validation";
import "server-only";
import { z } from "zod";
import { approvedPayloadHash } from "./approval";
import { accessToken, credentialKeyId, googleStatus, type Db } from "./google";
import { gmailSend, GoogleRequestError } from "./google-http";
import { googleRuntime } from "./google-runtime";
import type { Json } from "../supabase/database.types";
export class DispatchConflict extends Error {
  readonly status = 409;
}
type Context = { db: Db; organization: { id: string }; user: { id: string } };
export const approvalInput = z
  .object({
    lead_id: z.uuid(),
    request_key: z.uuid(),
    draft_updated_at: z.string().min(1).max(80),
    recipient: z.email(),
    sender_email: z.string().max(254),
    subject: z
      .string()
      .trim()
      .min(1)
      .max(160)
      .refine((s) => !/[\r\n]/.test(s)),
    expected_body: z.string().min(1).max(14000),
    confirmed: z.literal(true),
  })
  .strict();
export const dispatchInput = z
  .object({
    id: z.uuid(),
    approved_payload_hash: z.string().regex(/^[0-9a-f]{64}$/),
  })
  .strict();
async function control(
  c: Context,
  operation:
    "approve_email_delivery" | "claim_email_delivery" | "finish_email_delivery",
  payload: Json,
) {
  const result = await c.db.rpc(operation, { org: c.organization.id, payload });
  if (result.error) {
    if (["P0001", "23505", "23514"].includes(result.error.code))
      throw new DispatchConflict(
        "The saved draft, sender, suppression or approval changed. Review it again; no resend was made.",
      );
    throw Error(
      "Could not record the approved dispatch. Check delivery history before continuing.",
    );
  }
  return result.data;
}
async function verifiedSender(c: Context) {
  try {
    await accessToken(c.db, c.organization.id, c.user.id);
  } catch {
    throw new DispatchConflict(
      "The verified sender is disconnected. Reconnect Google before approval or sending.",
    );
  }
  const health = await googleStatus(c.db, c.organization.id);
  if (health.state !== "connected" || !health.sender_email)
    throw new DispatchConflict(
      "A connected, verified sender and complete identity are required.",
    );
  return health.sender_email;
}
export async function approveOutreach(c: Context, value: unknown) {
  const input = approvalInput.parse(value);
  if (!resolvedText(input.subject) || !resolvedText(input.expected_body))
    throw new DispatchConflict(placeholderError);
  const sender = await verifiedSender(c);
  if (sender !== input.sender_email.toLowerCase())
    throw new DispatchConflict(
      "Sender mailbox changed. Review the saved message again.",
    );
  const hash = approvedPayloadHash({
    organization_id: c.organization.id,
    lead_id: input.lead_id,
    sender_email: sender,
    to_email: input.recipient,
    subject: input.subject,
    body: input.expected_body,
  });
  return dispatchInput.parse(
    await control(c, "approve_email_delivery", {
      ...input,
      sender_email: sender,
      approved_payload_hash: hash,
      key_id: credentialKeyId(),
      runtime: googleRuntime(),
    }),
  );
}
/** Exactly one provider call after an atomic claim. Never called by the engine. */
export async function sendOutreach(
  c: Context,
  value: unknown,
  transport: typeof fetch = fetch,
) {
  const input = dispatchInput.parse(value);
  const sender = await verifiedSender(c);
  const token = await accessToken(c.db, c.organization.id, c.user.id);
  const claimed = await control(c, "claim_email_delivery", {
    ...input,
    key_id: credentialKeyId(),
    runtime: googleRuntime(),
  });
  if (!claimed)
    throw new DispatchConflict(
      "This dispatch was already attempted or cancelled. Check history; do not resend.",
    );
  const message = z
    .object({
      id: z.uuid(),
      lead_id: z.uuid(),
      sender_email: z.email(),
      recipient: z.email(),
      subject: z.string(),
      body: z.string(),
      approved_payload_hash: z.string(),
    })
    .parse(claimed);
  // Defense against an adapter returning a different payload than the DB claim.
  if (
    !resolvedText(message.subject) ||
    !resolvedText(message.body) ||
    message.sender_email !== sender ||
    approvedPayloadHash({
      organization_id: c.organization.id,
      lead_id: message.lead_id,
      sender_email: message.sender_email,
      to_email: message.recipient,
      subject: message.subject,
      body: message.body,
    }) !== input.approved_payload_hash
  ) {
    await control(c, "finish_email_delivery", { ...input, status: "failed" });
    throw new DispatchConflict(
      "Approved payload hash mismatch. No Gmail request was made.",
    );
  }
  let sent: { id: string; threadId?: string };
  try {
    sent = await gmailSend(token, message, transport);
  } catch (error) {
    const status =
      error instanceof GoogleRequestError &&
      error.status >= 400 &&
      error.status < 500 &&
      error.status !== 408
        ? "failed"
        : "unknown_outcome";
    // The durable dispatch_started event is already unknown_outcome if final storage fails.
    await control(c, "finish_email_delivery", { ...input, status }).catch(
      () => undefined,
    );
    return {
      status,
      message:
        status === "failed"
          ? "Gmail rejected this attempt. Review before any new approval."
          : "Delivery is uncertain. Check Gmail and history; never automatically resend.",
    };
  }
  try {
    await control(c, "finish_email_delivery", {
      ...input,
      status: "sent",
      message_id: sent.id,
      thread_id: sent.threadId ?? null,
    });
    return {
      status: "sent",
      provider_message_id: sent.id,
      thread_id: sent.threadId ?? null,
    };
  } catch {
    return {
      status: "unknown_outcome",
      provider_message_id: sent.id,
      thread_id: sent.threadId ?? null,
      message:
        "Gmail returned an ID, but CRM confirmation is uncertain. Check history; do not resend.",
    };
  }
}
