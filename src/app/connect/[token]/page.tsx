import "@/components/agent/directive.css";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { tokenHash, boundGrant } from "@/lib/models/links";
import { AuthShell } from "@/components/auth-shell";
import { z } from "zod";
export const dynamic = "force-dynamic";
const schema = z.object({
  organization_id: z.uuid(),
  organization_name: z.string(),
  provider_kind: z.string(),
  expires_at: z.string(),
  approved: z.boolean(),
});
export default async function Connect({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  let hash: string;
  try {
    hash = tokenHash(token);
  } catch {
    return <p>Invalid connection link.</p>;
  }
  const db = await createClient(),
    user = (await db.auth.getUser()).data.user;
  if (!user) redirect(`/login?next=${encodeURIComponent(`/connect/${token}`)}`);
  // Resolve only the caller's own link; do not infer the tenant from a website or active-org cookie.
  const resolved = await db.rpc("resolve_connection_link", { link_hash: hash });
  const bound = z
    .object({ organization_id: z.uuid() })
    .safeParse(resolved.data);
  if (!bound.success)
    return (
      <AuthShell
        title="Link unavailable."
        eyebrow="Connection approval"
        description="This link is expired, used, revoked or belongs to another account."
      >
        <a href="/dashboard">Return to workspace</a>
      </AuthShell>
    );
  const org = bound.data.organization_id,
    check = await db.rpc("connection_link_control", {
      org,
      payload: { op: "inspect", token_hash: hash },
    }),
    parsed = schema.safeParse(check.data);
  if (!parsed.success)
    return <p>This link is unavailable. Request another from Settings.</p>;
  const item = parsed.data;
  async function approve() {
    "use server";
    const db = await createClient(),
      u = (await db.auth.getUser()).data.user;
    if (!u) redirect(`/login?next=${encodeURIComponent(`/connect/${token}`)}`);
    const result = await db.rpc("connection_link_control", {
        org,
        payload: { op: "approve", token_hash: hash },
      }),
      value = schema.safeParse(result.data);
    if (result.error || !value.success || !value.data.approved)
      redirect("/login?error=connection");
    const jar = await cookies();
    jar.set("ir_org", org, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 31536000,
    });
    // The signed, short-lived binding prevents a stale approval form from saving
    // into another organization after a workspace switch.
    const key =
      process.env.MODEL_CONNECTION_ENCRYPTION_KEY ||
      process.env.OAUTH_TOKEN_ENCRYPTION_KEY;
    if (key)
      jar.set("ir_connect_grant", boundGrant(org, u.id, key), {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 600,
      });
    redirect(
      value.data.provider_kind === "paired_pc"
        ? "/dashboard/settings?paired=approved"
        : value.data.provider_kind === "google"
          ? "/dashboard/connections?google=signin"
          : `/dashboard/agents?panel=settings&connect=${encodeURIComponent(value.data.provider_kind)}`,
    );
  }
  return (
    <AuthShell
      title={`Connect ${item.provider_kind}.`}
      eyebrow="Approve connection"
      description={`Organization: ${item.organization_name}`}
    >
      <section className="directive-ui">
        <p>
          Signed in as {user.email}. Expires{" "}
          {new Date(item.expires_at).toLocaleString("en-US", {
            timeZone: "America/New_York",
          })}{" "}
          Eastern.
        </p>
        <p>
          {item.provider_kind === "paired_pc"
            ? "This grants the original Windows PC access to claim prepared business draft tasks. No inbox, payroll or sending access. The phone will not receive its device credential."
            : item.provider_kind === "google"
              ? "Continue to Google consent for your mailbox and calendar. Google will show the exact scopes before you allow access."
              : "Start provider setup in this organization. API keys are entered over HTTPS and encrypted on the server. Paid usage requires a separate explicit choice."}
        </p>
        <form action={approve}>
          <button className="min-h-12 w-full rounded-xl bg-primary px-5 text-primary-foreground">
            Approve &amp; continue
          </button>
        </form>
        <a className="inline-flex min-h-12 items-center" href="/dashboard">
          Cancel
        </a>
      </section>
    </AuthShell>
  );
}
