import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { pathToFileURL } from "node:url";
export const provisionInput = z.strictObject({
  email: z.email(),
  captureId: z.uuid().optional(),
  company: z.string().trim().min(2).max(100),
  plan: z.enum(["launch", "transfer", "operator", "portfolio", "demo"]),
});
type Input = z.infer<typeof provisionInput>;
export async function provision(
  input: Input,
  admin: SupabaseClient,
  origin: string,
  send: (email: string, link: string) => Promise<void>,
) {
  const { email, company, plan } = provisionInput.parse(input);
  const created = await admin.auth.admin.createUser({
    email,
    email_confirm: false,
    app_metadata: { portal_invited: true },
  });
  if (created.error || !created.data.user)
    throw Error(
      "Could not create a new Auth user. Existing accounts are never overwritten.",
    );
  const account = created.data.user.id;
  const result = await admin.rpc("portal_provision", {
    account,
    company,
    chosen_plan: plan,
    capture_id: input.captureId ?? null,
  });
  if (result.error || !result.data)
    throw Error(
      "Workspace creation failed. Inspect the unconfirmed Auth user before retrying.",
    );
  const invite = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });
  if (
    invite.error ||
    invite.data.user.id !== account ||
    !invite.data.properties.hashed_token
  )
    throw Error("Workspace created. Generate a fresh sign-in link manually.");
  const confirm = new URL("/auth/confirm", origin);
  confirm.searchParams.set("token_hash", invite.data.properties.hashed_token);
  await send(email, confirm.toString());
  return { organization_id: z.uuid().parse(result.data), plan };
}
async function main() {
  const cfg = z
    .object({
      WEBSITE_STAGE: z.literal("preview"),
      WEBSITE_STAGING_SUPABASE_URL: z.url(),
      WEBSITE_STAGING_SECRET_KEY: z.string().min(1),
      PORTAL_ORIGIN: z.url(),
      WEBSITE_TEST_RECIPIENT: z.email(),
      RESEND_API_KEY: z.string().min(1),
      WEBSITE_MAIL_FROM: z.string().min(1),
    })
    .parse(process.env);
  const input = provisionInput.parse({
    email: process.env.PORTAL_INVITE_EMAIL,
    company: process.env.PORTAL_COMPANY,
    captureId: process.env.PORTAL_CAPTURE_ID,
    plan: process.env.PORTAL_PLAN,
  });
  if (
    process.argv[2] !== "--invite" ||
    input.email !== cfg.WEBSITE_TEST_RECIPIENT ||
    !cfg.PORTAL_ORIGIN.startsWith("https://") ||
    !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(
      cfg.WEBSITE_STAGING_SUPABASE_URL,
    )
  )
    throw Error("Preview only. Check the staging URL and test recipient.");
  const db = createClient(
    cfg.WEBSITE_STAGING_SUPABASE_URL,
    cfg.WEBSITE_STAGING_SECRET_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const receipt = await provision(
    input,
    db,
    cfg.PORTAL_ORIGIN,
    async (email, link) => {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + cfg.RESEND_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: cfg.WEBSITE_MAIL_FROM,
          to: [email],
          subject: "Your iRRELEVANT OS workspace",
          text:
            "Open your workspace using this one-time link. " +
            (input.plan === "demo"
              ? "Demo access expires 24 hours after setup. "
              : "") +
            "Use this email for future sign-ins.\n\n" +
            link,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw Error("Invitation delivery failed.");
    },
  );
  console.log(receipt);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch(() => {
    console.error(
      "Provisioning incomplete. Check the test recipient, Auth users, portal plans and mail delivery before retrying.",
    );
    process.exitCode = 1;
  });
