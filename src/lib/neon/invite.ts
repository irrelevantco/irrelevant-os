import { z } from "zod";
import type { Query } from "../website/rpc";
export const provisionInput = z.strictObject({
  email: z.email().toLowerCase(),
  company: z.string().trim().min(2).max(100),
  plan: z.enum(["launch", "transfer", "operator", "portfolio", "demo"]),
  captureId: z.uuid().optional(),
});
export async function invite(
  query: Query,
  input: z.infer<typeof provisionInput>,
) {
  const { email, company, plan, captureId } = provisionInput.parse(input);
  if (captureId) {
    const [match] = await query(
      "select 1 from private.website_demo_profiles d join private.website_requests r on d.capture_id=r.id where r.id=$1 and lower(r.submission->>'contact')=$2",
      [captureId, email],
    );
    if (!match || plan === "demo") throw Error("Profile mismatch");
  }
  await query(
    "insert into auth.preview_invites(email,company,plan,capture_id,expires_at) values($1,$2,$3,nullif($4,'')::uuid,now()+interval '24 hours')",
    [email, company, plan, captureId ?? ""],
  );
}

// Call only inside the transaction that applies the restricted role.
export async function redeem(
  query: Query,
  user: { id: string; email: string; emailVerified: boolean },
) {
  if (!user.emailVerified || !user.id) throw Error("Verification required");
  const email = z.email().parse(user.email).toLowerCase();
  const [row] = await query(
    "select *,expires_at>now() as valid from auth.preview_invites where email=$1 for update",
    [email],
  );
  if (!row || (row.subject && row.subject !== user.id))
    throw Error("Not invited");
  if (row.account) return z.uuid().parse(row.account);
  if (!row.valid) throw Error("Invite expired");
  const account = crypto.randomUUID();
  await query(
    `insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values($1,$2,now(),'{"portal_invited":true}')`,
    [account, email],
  );
  await query("select public.portal_provision($1,$2,$3,nullif($4,'')::uuid)", [
    account,
    String(row.company),
    String(row.plan),
    String(row.capture_id ?? ""),
  ]);
  await query(
    "update auth.preview_invites set subject=$1,account=$2 where email=$3",
    [user.id, account, email],
  );
  return account;
}
