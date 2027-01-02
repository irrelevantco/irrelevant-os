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

// Read-only operator check. Never include contact, account or capture identifiers in the result.
export async function transferStatus(
  query: Query,
  input: z.infer<typeof provisionInput>,
) {
  const { email, company, plan, captureId } = provisionInput.parse(input);
  if (!captureId || plan === "demo")
    return "A capture and an approved client plan are required";
  const [row] = await query(
    `
    select r.id is not null as captured,
      lower(r.submission->>'contact')=$2 as matched,
      d.stage in ('free','plan') as completed,
      i.email is not null as invited,
      i.account is not null as redeemed,
      i.expires_at>now() as valid,
      i.capture_id=$1 and i.company=$3 and i.plan=$4 as linked,
      exists(select from private.portal_plans p where p.capture_id=$1) as used,
      exists(select from private.portal_plans p
        join public.organization_members m on m.organization_id=p.organization_id and m.user_id=p.user_id
        where p.capture_id=$1 and p.user_id=i.account and p.plan=$4 and m.role='owner') as transferred
    from (select 1) probe
    left join private.website_requests r on r.id=$1
    left join private.website_demo_profiles d on d.capture_id=r.id
    left join auth.preview_invites i on i.email=$2
  `,
    [captureId, email, company, plan],
  );
  if (!row?.captured || !row.matched) return "Matching email capture required";
  if (row.linked && row.transferred) return "Profile linked to owner workspace";
  if (row.redeemed || row.used)
    return "Existing account or linked profile — do not reinvite";
  if (!row.completed)
    return "Finish the OS demo and choose a tier or free Spotlight";
  if (!row.invited) return "Ready for first-time invitation review";
  if (!row.linked) return "Different invitation already exists";
  return row.valid
    ? "Matching invitation pending redemption"
    : "Matching invitation expired";
}
