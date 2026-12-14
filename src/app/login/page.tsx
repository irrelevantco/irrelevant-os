import { LinkSignIn } from "@/components/models/sign-in";
import { safeNext } from "@/lib/models/links";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/forms";
import { AuthShell } from "@/components/auth-shell";
import { createClient, isConfigured } from "@/lib/supabase/server";
import { operatorAllowed } from "@/lib/operator-access";
import { signOut } from "@/app/actions";
// Desktop builds intentionally contain no backend credentials; read configuration per request.
export const dynamic = "force-dynamic";
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; entry?: string; next?: string }>;
}) {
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
  if (current && (allowed || companyEnabled))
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
      <LinkSignIn next={safeNext(next)} />
      <p className="my-4">Or sign in with your password</p>
      <AuthForm
        next={safeNext(next)}
        mode="login"
        entry={entry === "operator" ? "operator" : undefined}
      />
      <Link
        className="mt-5 inline-flex min-h-11 items-center text-sm text-primary underline"
        href={entry === "operator" ? "/login" : "/login?entry=operator"}
      >
        {entry === "operator"
          ? "Company sign in"
          : "Operator portal / admin sign in"}
      </Link>
      <p className="mt-6 text-sm text-muted-foreground">
        First time here?{" "}
        <Link href="/signup" className="text-foreground underline">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}
