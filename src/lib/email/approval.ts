import { createHash } from "node:crypto";
export type Reply = {
  organization_id: string;
  lead_id: string;
  thread_id: string;
  sender_email: string;
  to_email: string;
  subject: string;
  body: string;
};
export function replyHash({
  organization_id,
  lead_id,
  thread_id,
  sender_email,
  to_email,
  subject,
  body,
}: Reply) {
  return createHash("sha256")
    .update(
      JSON.stringify({
        organization_id,
        lead_id,
        thread_id,
        sender_email,
        to_email,
        subject,
        body,
      }),
    )
    .digest("hex");
}
