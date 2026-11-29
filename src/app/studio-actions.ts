"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireContext } from "@/lib/context";
import {
  employeeSchema,
  preferencesSchema,
  shiftSchema,
  shiftTimes,
} from "@/lib/studio/contracts";
import type { ActionState } from "@/lib/domain";
const value = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
async function owner() {
  const c = await requireContext();
  if (c.role !== "owner") throw Error("Workspace owner access required.");
  return c;
}
const errorState = (e: unknown): ActionState => ({
  error:
    e instanceof z.ZodError
      ? e.issues[0]?.message
      : e instanceof Error
        ? e.message
        : "Could not save this change.",
});
export async function saveStudioSetup(
  _: ActionState,
  f: FormData,
): Promise<ActionState> {
  try {
    const { db, organization } = await owner();
    const input = preferencesSchema.parse(
      Object.fromEntries(
        ["workflow", "payroll_provider", "payroll_cadence"].map((k) => [
          k,
          value(f, k),
        ]),
      ),
    );
    const r = await db
      .from("studio_preferences")
      .upsert({
        ...input,
        organization_id: organization.id,
        updated_at: new Date().toISOString(),
      });
    if (r.error) throw Error(r.error.message);
    revalidatePath("/dashboard", "layout");
    return { success: "Workspace setup saved." };
  } catch (e) {
    return errorState(e);
  }
}
export async function saveEmployee(
  _: ActionState,
  f: FormData,
): Promise<ActionState> {
  try {
    const { db, organization } = await owner();
    const input = employeeSchema.parse(
      Object.fromEntries(
        ["name", "work_email", "employee_code", "department", "status"].map(
          (k) => [k, value(f, k)],
        ),
      ),
    );
    const id = value(f, "id");
    const r = id
      ? await db
          .from("company_employees")
          .update(input)
          .eq("id", z.uuid().parse(id))
          .eq("organization_id", organization.id)
          .select("id")
          .single()
      : await db
          .from("company_employees")
          .insert({ ...input, organization_id: organization.id });
    if (r.error)
      throw Error(
        r.error.code === "23505"
          ? "Employee code already exists in this workspace."
          : r.error.message,
      );
    revalidatePath("/dashboard/company");
    return { success: "Employee saved." };
  } catch (e) {
    return errorState(e);
  }
}
export async function scheduleShift(
  _: ActionState,
  f: FormData,
): Promise<ActionState> {
  try {
    const { db, organization } = await owner();
    const input = shiftSchema.parse({
      employee_id: value(f, "employee_id"),
      ...shiftTimes(
        value(f, "date"),
        z
          .enum(["morning", "afternoon", "night", "custom"])
          .parse(value(f, "preset")),
        value(f, "start"),
        value(f, "end"),
      ),
    });
    const r = await db
      .from("company_shifts")
      .insert({ ...input, organization_id: organization.id });
    if (r.error) throw Error(r.error.message);
    revalidatePath("/dashboard/company");
    return { success: "Shift scheduled in Eastern Time." };
  } catch (e) {
    return errorState(e);
  }
}
export async function cancelShift(
  _: ActionState,
  f: FormData,
): Promise<ActionState> {
  try {
    const { db, organization } = await owner();
    const r = await db
      .from("company_shifts")
      .update({ status: "cancelled" })
      .eq("organization_id", organization.id)
      .eq("id", z.uuid().parse(value(f, "id")))
      .select("id")
      .single();
    if (r.error)
      throw Error("Shift could not be cancelled. Reload and try again.");
    revalidatePath("/dashboard/company");
    return { success: "Shift cancelled." };
  } catch (e) {
    return errorState(e);
  }
}
