import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient, isConfigured } from "./supabase/server";
import { portalAccess } from "@/lib/website/access";
import { operatorAllowed } from "./operator-access";
export const requireUser = cache(async () => {
  if (!isConfigured()) redirect("/setup");
  const db = await createClient();
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  if (error || !user) redirect("/login");
  const active = await db.rpc("operator_sessions", {
    payload: { op: "active" },
  });
  if (active.error || !(active.data as { active?: boolean })?.active) {
    await db.auth.signOut({ scope: "local" });
    redirect("/login?error=session");
  }
  const portal = await portalAccess(db, user);
  if (portal === false) {
    await db.auth.signOut({ scope: "local" });
    redirect("/login?error=session");
  }
  if (
    portal === null &&
    !operatorAllowed(
      user.email,
      process.env.OPERATOR_EMAIL_ALLOWLIST,
      process.env.NODE_ENV === "production",
    )
  ) {
    const admission = await db.rpc("company_admission", {
      payload: { op: "state" },
    });
    if (
      !admission.data ||
      typeof admission.data !== "object" ||
      Array.isArray(admission.data) ||
      admission.data.enabled !== true
    )
      redirect("/login?access=restricted");
  }
  return { db, user };
});
export const requireContext = cache(async () => {
  const { db, user } = await requireUser();
  const { data: memberships, error } = await db
    .from("organization_members")
    .select("role, organization:organizations!inner(id, name)")
    .eq("user_id", user.id)
    .order("created_at");
  if (error)
    throw new Error(
      "Could not load your organizations. Check the database migration and connection.",
    );
  if (!memberships?.length) redirect("/onboarding");
  const activeId = (await cookies()).get("ir_org")?.value;
  const membership =
    memberships.find((m) => m.organization.id === activeId) ?? memberships[0];
  return {
    db,
    user,
    organization: membership.organization,
    role: membership.role,
    memberships,
  };
});
