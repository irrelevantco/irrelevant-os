import { LinkSignIn } from "@/components/models/sign-in";
import { safeNext } from "@/lib/models/links";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/forms";
import { AuthShell } from "@/components/auth-shell";
import { createClient, isConfigured } from "@/lib/supabase/server";
import { portalAccess } from "@/lib/website/access";
import { operatorAllowed } from "@/lib/operator-access";
import { signOut } from "@/app/actions";
// Desktop builds intentionally contain no backend credentials; read configuration per request.
export const dynamic = "force-dynamic";
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; entry?: string; next?: string }>;
}) {
  if (process.env.WEBSITE_STAGE==="preview" && process.env.NEON_DATABASE_URL && !isConfigured()) redirect("/neon");
  if (!isConfigured()) redirect("/setup");
  const db = await createClient();
  const current = (await db.auth.getUser()).data.user;
  const allowed = operatorAllowed(
    current?.email,
    process.env.OPERATOR_EMAIL_ALLOWLIST,
    process.env.NODE_ENV === "production",
  );
  const { error, entry, next } = await searchParams;
  const admission = current
    ? await db.rpc("company_admission", { payload: { op: "state" } })
    : null;
  const companyEnabled = Boolean(
    admission?.data &&
    typeof admission.data === "object" &&
    !Array.isArray(admission.data) &&
    admission.data.enabled === true,
  );
  const portal = await portalAccess(db, current);
  if (current && (portal ?? (allowed || companyEnabled)))
    redirect(
      safeNext(next || (entry === "operator" ? "/operator" : "/dashboard")),
    );
  return (
    <AuthShell
      eyebrow="Your next move"
      title={entry === "operator" ? "Operator access." : "Welcome back."}
      description="Sign in to your organization’s acquisition workspace."
    >
      {error && (
        <p role="alert" className="mb-4 text-sm text-red-300">
          {error === "google"
            ? "Google app sign-in is unavailable. Check Supabase Google provider setup, or use your email link or password."
            : "This sign-in or connection link could not be verified. Request a new link or use your password."}
        </p>
      )}
      {current && !allowed && (
        <div className="mb-5 text-sm">
          <p>
            This account is not an approved operator. Contact the workspace
            owner.
          </p>
          <form action={signOut}>
            <button className="mt-3 text-primary underline">
              Sign out and use another account
            </button>
          </form>
        </div>
      )}
      <LinkSignIn
        next={safeNext(
          next || (entry === "operator" ? "/operator" : "/dashboard"),
        )}
      >
        <AuthForm
          next={safeNext(next)}
          mode="login"
          entry={entry === "operator" ? "operator" : undefined}
        />
      </LinkSignIn>
      <footer className="auth-footer">
        <Link href="/signup">Create an account</Link>
        <Link href={entry === "operator" ? "/login" : "/login?entry=operator"}>
          {entry === "operator" ? "Company sign in" : "Operator portal"}
        </Link>
      </footer>
    </AuthShell>
  );
}
