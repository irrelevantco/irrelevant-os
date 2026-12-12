"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireContext } from "@/lib/context";
import {
  blueprintSchema,
  productionSchema,
  applicantSchema,
  staffingClientSchema,
} from "@/lib/workspace/blueprint";
import type { ActionState } from "@/lib/domain";
export async function saveBlueprint(
  _: ActionState,
  f: FormData,
): Promise<ActionState> {
  try {
    const { db, organization, role } = await requireContext();
    if (role !== "owner")
      throw Error("Only the workspace owner can configure this company.");
    const raw = String(f.get("blueprint") ?? "");
    if (raw.length > 16000) throw Error("Workspace setup is too large.");
    const input = blueprintSchema.parse(JSON.parse(raw));
    const revision = z.coerce.number().int().min(0).parse(f.get("revision"));
    const record = {
      ...input,
      navigation: input.navigation,
      organization_id: organization.id,
      revision: revision + 1,
      updated_at: new Date().toISOString(),
    };
    const r = revision
      ? await db
          .from("workspace_blueprints")
          .update(record)
          .eq("organization_id", organization.id)
          .eq("revision", revision)
          .select("revision")
          .single()
      : await db
          .from("workspace_blueprints")
          .insert(record)
          .select("revision")
          .single();
    if (r.error)
      throw Error(
        "Setup could not be saved. Reload to check for another owner's changes or apply the database update.",
      );
    revalidatePath("/dashboard", "layout");
    return {
      success:
        "Company setup saved. Your navigation and starting workflows are ready.",
    };
  } catch (e) {
    return {
      error:
        e instanceof z.ZodError
          ? e.issues[0]?.message
          : e instanceof Error
            ? e.message
            : "Could not save setup.",
    };
  }
}
export async function saveOperationsRecord(
  _: ActionState,
  f: FormData,
): Promise<ActionState> {
  try {
    const { db, organization, role } = await requireContext();
    if (role !== "owner") throw Error("Workspace owner access required.");
    const kind = z
      .enum(["production", "applicants", "clients", "jobs"])
      .parse(f.get("kind"));
    const fields = Object.fromEntries(f);
    const jobSchema = z.object({
      name: z.string().trim().min(1).max(120),
      customer: z.string().trim().max(120),
      due_on: z.iso.date(),
      status: z.enum(["planned", "in_progress", "complete", "cancelled"]),
    });
    const table = {
      production: "production_orders",
      applicants: "staffing_applicants",
      clients: "staffing_clients",
      jobs: "service_jobs",
    } as const;
    const input =
      kind === "production"
        ? productionSchema.parse(fields)
        : kind === "applicants"
          ? applicantSchema.parse(fields)
          : kind === "clients"
            ? staffingClientSchema.parse(fields)
            : jobSchema.parse(fields);
    const id = String(f.get("id") ?? "");
    const r = id
      ? await db
          .from(table[kind])
          .update(input)
          .eq("organization_id", organization.id)
          .eq("id", z.uuid().parse(id))
          .select("id")
          .single()
      : await db
          .from(table[kind])
          .insert({ ...input, organization_id: organization.id });
    if (r.error)
      throw Error(
        "Record could not be saved. Reload and check the database update.",
      );
    revalidatePath("/dashboard", "layout");
    return { success: "Record saved." };
  } catch (e) {
    return {
      error:
        e instanceof z.ZodError
          ? e.issues[0]?.message
          : e instanceof Error
            ? e.message
            : "Could not save record.",
    };
  }
}
