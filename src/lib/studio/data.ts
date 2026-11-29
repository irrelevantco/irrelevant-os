import "server-only";
import { workspaceExperience } from "@/lib/creator/data";
import { cache } from "react";
import { requireContext } from "@/lib/context";
import { missingDatabaseMigration } from "@/lib/database-failure";
import { preferencesSchema } from "./contracts";
export const studioPreferences = cache(async () => {
  const { db, organization, role } = await requireContext();
  if (role !== "owner")
    return {
      workflow: "agency" as const,
      payroll_provider: "undecided" as const,
      payroll_cadence: "biweekly" as const,
      missing: false,
    };
  const experience = await workspaceExperience();
  const r = await db
    .from("studio_preferences")
    .select("*")
    .eq("organization_id", organization.id)
    .maybeSingle();
  if (r.error && !missingDatabaseMigration(r.error))
    throw Error("Could not load workspace setup.");
  return {
    ...preferencesSchema.parse(
      r.data ?? {
        workflow: experience.kind === "creator" ? "creator" : "agency",
        payroll_provider: "undecided",
        payroll_cadence: "biweekly",
      },
    ),
    missing: missingDatabaseMigration(r.error),
  };
});
