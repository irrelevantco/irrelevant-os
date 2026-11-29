"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireContext } from "@/lib/context";
import { CREATOR_FIELDS } from "@/lib/creator/fields";
import {
  creatorProfileSchema,
  goalCents,
  workspaceKindSchema,
} from "@/lib/creator/contracts";
import type { ActionState } from "@/lib/domain";
import type { Json } from "@/lib/supabase/database.types";
const v = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const fail = (e: unknown): ActionState => ({
  error:
    e instanceof z.ZodError
      ? e.issues[0]?.message
      : e instanceof Error
        ? e.message
        : "Could not save creator information.",
});
const revision = (f: FormData) =>
  z.coerce.number().int().nonnegative().parse(f.get("revision"));
export async function configureWorkspace(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  try {
    const { db, organization, role } = await requireContext();
    if (role !== "owner")
      throw Error("Only the workspace owner may change its experience.");
    z.literal("on").parse(form.get("confirmed"));
    const r = await db.rpc("configure_workspace_experience", {
      org: organization.id,
      kind: workspaceKindSchema.parse(form.get("kind")),
      expected_revision: revision(form),
    });
    if (r.error) throw Error(r.error.message);
    revalidatePath("/dashboard", "layout");
    return {
      success:
        "Workspace experience saved. Existing records and permissions are retained.",
    };
  } catch (e) {
    return fail(e);
  }
}
export async function saveCreatorProfile(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  try {
    const { db, organization, role } = await requireContext();
    if (role !== "owner")
      throw Error("Only the workspace owner may edit the creator profile.");
    const document = creatorProfileSchema.parse({
      ...Object.fromEntries(CREATOR_FIELDS.map((f) => [f.key, v(form, f.key)])),
      visibility: "private",
      claims_status: "self_reported",
      availability: v(form, "availability"),
      work_mode: v(form, "work_mode"),
      website: v(form, "website") || null,
      portfolio_links: v(form, "portfolio_links")
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean),
      monthly_income_goal_cents: goalCents(v(form, "monthly_income_goal")),
      weekly_hours:
        v(form, "weekly_hours") === "" ? null : Number(v(form, "weekly_hours")),
      milestone_due_on: v(form, "milestone_due_on"),
      milestone_status: v(form, "milestone_status"),
    });
    const r = await db.rpc("save_creator_profile", {
      org: organization.id,
      document: document as unknown as Json,
      expected_revision: revision(form),
    });
    if (r.error) throw Error(r.error.message);
    revalidatePath("/dashboard/creator");
    return {
      success: "Private creator profile saved. Nothing was published or sent.",
    };
  } catch (e) {
    return fail(e);
  }
}
