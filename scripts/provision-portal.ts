import { transactionalEmail } from "../src/lib/website/transactional-email";
import { createHash } from "node:crypto";
import { database } from "../src/lib/neon/database";
import { invite, provisionInput, transferStatus } from "../src/lib/neon/invite";
import { ready } from "../src/lib/neon/readiness";
import { previewOrigin } from "../src/lib/neon/preview";

async function main() {
  const input = provisionInput.parse({
    email: process.env.PORTAL_INVITE_EMAIL?.trim(),
    company: process.env.PORTAL_COMPANY,
    plan: process.env.PORTAL_PLAN,
    captureId: process.env.PORTAL_CAPTURE_ID || undefined,
  });
  const action = process.argv[2];
  if (
    !["--invite", "--notify", "--check-transfer"].includes(action) ||
    input.plan === "demo"
  )
    throw Error();
  const db = database();
  try {
    if (!(await ready())) throw Error();
    if (action === "--check-transfer") {
      console.log(await transferStatus((q, p) => db.unsafe(q, p), input));
      return;
    }
    if (action === "--invite") {
      await db.begin(async (tx) => {
        await tx`select pg_advisory_xact_lock(hashtext(${input.email}))`;
        const [existing] =
          await tx`select company,plan,capture_id,account,expires_at>now() as valid from auth.preview_invites where email=${input.email} for update`;
        if (!existing)
          return invite((sql, params) => tx.unsafe(sql, params), input);
        if (
          existing.account ||
          existing.company !== input.company ||
          existing.plan !== input.plan ||
          existing.capture_id !== (input.captureId ?? null)
        )
          throw Error();
        if (!existing.valid)
          await tx`update auth.preview_invites set expires_at=now()+interval '24 hours' where email=${input.email} and account is null`;
      });
      console.log(
        "Invitation approved. Confirm the managed account before sending.",
      );
      return;
    }
    const from = process.env.WEBSITE_MAIL_FROM,
      key = process.env.RESEND_API_KEY;
    if (!from || !key) throw Error();
    const [pending] =
      await db`select i.expires_at::text as expiry from auth.preview_invites i
      where i.email=${input.email} and i.company=${input.company} and i.plan=${input.plan}
      and i.capture_id is not distinct from ${input.captureId ?? null}::uuid
      and i.account is null and i.expires_at>now()
      and exists (select 1 from neon_auth."user" u where lower(u.email)=i.email)`;
    if (!pending) throw Error();
    const id = createHash("sha256")
      .update(input.email + "|" + pending.expiry)
      .digest("hex");
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        "Idempotency-Key": "portal-" + id,
      },
      body: JSON.stringify({
        from,
        to: [input.email],
        subject: "Your iRRELEVANT CO workspace invitation",
        ...transactionalEmail(
          [
            "Your invitation is ready.",
            "Open " + previewOrigin + "/portal and enter this email address.",
            "Choose Send sign-in link, then open the new email in the same browser. No password is needed.",
          ],
          true,
        ),
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      console.error("Mail status", response.status);
      throw Error();
    }
    console.log(
      "Invitation accepted for delivery. Confirm receipt with the recipient.",
    );
  } finally {
    await db.end();
  }
}
main().catch((err) => {
  if (err instanceof Error && err.message === "Profile mismatch") {
    console.error(
      "Transfer blocked. The invitation must use the email on the saved Spotlight profile.",
    );
    process.exitCode = 1;
    return;
  }
  console.error(
    "Provisioning stopped. Check the approved account, invitation, capture and mail configuration.",
  );
  process.exitCode = 1;
});
