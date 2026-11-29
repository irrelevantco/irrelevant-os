import "server-only";
import { cache } from "react";
import { requireContext } from "@/lib/context";
import { missingDatabaseMigration } from "@/lib/database-failure";
import { creatorProfileSchema, workspaceKindSchema } from "./contracts";
export const workspaceExperience = cache(async () => {
  const { db, organization } = await requireContext();
  const r = await db
    .from("workspace_experiences")
    .select("kind,revision")
    .eq("organization_id", organization.id)
    .maybeSingle();
  if (missingDatabaseMigration(r.error))
    return { kind: "business" as const, revision: 0, missing: true };
  if (r.error) throw Error("Could not load this workspace experience.");
  return {
    kind: workspaceKindSchema.parse(r.data?.kind ?? "business"),
    revision: r.data?.revision ?? 0,
    missing: false,
  };
});
export async function creatorProfile() {
  const { db, organization, role } = await requireContext();
  if (role !== "owner") return null;
  const r = await db
    .from("creator_profiles")
    .select("*")
    .eq("organization_id", organization.id)
    .maybeSingle();
  if (r.error)
    throw Error(
      "Could not load the private creator profile. Check the database update.",
    );
  return r.data
    ? { ...r.data, document: creatorProfileSchema.parse(r.data.document) }
    : null;
}
