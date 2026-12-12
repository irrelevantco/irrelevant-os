import { SiteAdmission } from "@/components/workspace/site-admission";
import { admissionStateSchema } from "@/lib/admission/contracts";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/context";
import { AuthShell } from "@/components/auth-shell";
import { OrganizationForm } from "@/components/forms";
import { signOut } from "@/app/actions";
// Desktop builds intentionally contain no backend credentials; read configuration per request.
export const dynamic = "force-dynamic";
export default async function Onboarding() {
  const { db, user } = await requireUser();
  const { data, error } = await db
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .limit(1);
  if (error)
    throw new Error(
      "Could not check organization membership. Apply the database migration.",
    );
  const admission = await db.rpc("company_admission", {
    payload: { op: "state" },
  });
  const state = admissionStateSchema.safeParse(admission.data);
  const gated = state.success && state.data.enabled && !state.data.operator;
  const pending = gated ? state.data.sites.filter((s) => !s.verified) : [];
  if (data?.length && (!gated || !pending.length)) redirect("/dashboard");
  return (
    <AuthShell
      eyebrow="01 / Your foundation"
      title={gated ? "Verify your company." : "Give it a home."}
      description="Name your company workspace. Next, a few questions will shape its tools and starting workflows."
    >
      {gated ? (
        <SiteAdmission state={{ ...state.data, sites: pending }} />
      ) : (
        <OrganizationForm />
      )}
      <form action={signOut} className="mt-6">
        <button className="text-sm text-muted-foreground underline">
          Sign out of {user.email}
        </button>
      </form>
    </AuthShell>
  );
}
