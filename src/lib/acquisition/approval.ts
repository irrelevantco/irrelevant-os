import { createHash } from "node:crypto";
import { z } from "zod";
export const approvedPayloadSchema = z
  .object({
    organization_id: z.uuid().transform((s) => s.toLowerCase()),
    lead_id: z.uuid().transform((s) => s.toLowerCase()),
    sender_email: z.email().transform((s) => s.trim().toLowerCase()),
    to_email: z.email().transform((s) => s.trim().toLowerCase()),
    subject: z
      .string()
      .trim()
      .min(1)
      .max(160)
      .refine((s) => !/[\r\n]/.test(s)),
    body: z.string().min(1).max(14000),
  })
  .strict();
export type ApprovedPayload = z.infer<typeof approvedPayloadSchema>;
/** Fixed key order, UTF-8 JSON, normalized mailbox/UUID case, exact body bytes. */
export function canonicalApprovalPayload(value: ApprovedPayload) {
  const p = approvedPayloadSchema.parse(value);
  return JSON.stringify({
    organization_id: p.organization_id,
    lead_id: p.lead_id,
    sender_email: p.sender_email,
    to_email: p.to_email,
    subject: p.subject,
    body: p.body,
  });
}
export function approvedPayloadHash(value: ApprovedPayload) {
  return createHash("sha256")
    .update(canonicalApprovalPayload(value), "utf8")
    .digest("hex");
}
/** Date-only task, not an agreed meeting. No invented local clock time or invite. */
export function nextBusinessDay(instant: Date) {
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
  const day = new Date(`${date}T12:00:00Z`);
  do {
    day.setUTCDate(day.getUTCDate() + 1);
  } while ([0, 6].includes(day.getUTCDay()));
  return day.toISOString().slice(0, 10);
}
