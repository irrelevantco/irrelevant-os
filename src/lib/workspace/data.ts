import "server-only";
import { cache } from "react";
import { requireContext } from "@/lib/context";
import { missingDatabaseMigration } from "@/lib/database-failure";
import { blueprintSchema } from "./blueprint";
export const workspaceBlueprint = cache(async () => {
  const { db, organization, role } = await requireContext();
  if (role !== "owner") return { blueprint: null, revision: 0, missing: false };
  const r = await db
    .from("workspace_blueprints")
    .select("*")
    .eq("organization_id", organization.id)
    .maybeSingle();
  if (r.error && !missingDatabaseMigration(r.error))
    throw Error("Could not load company setup.");
  const parsed = blueprintSchema.safeParse(r.data);
  return {
    blueprint: parsed.success ? parsed.data : null,
    revision: r.data?.revision ?? 0,
    missing: missingDatabaseMigration(r.error),
  };
});
