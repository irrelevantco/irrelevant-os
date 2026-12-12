"use server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireContext } from "@/lib/context";
import { parseCreativeLibrary } from "@/lib/studio/references";
import type { Json } from "@/lib/supabase/database.types";
import type { ActionState } from "@/lib/domain";
export async function importStudioReference(
  _: ActionState,
  f: FormData,
): Promise<ActionState> {
  try {
    const { db, organization, role } = await requireContext();
    if (role !== "owner") throw Error("Workspace owner access required.");
    const raw = String(f.get("document") ?? "");
    const parsed = parseCreativeLibrary(raw);
    const source = z.string().trim().min(1).max(160).parse(f.get("filename"));
    const rows = parsed.map((p) => ({
      organization_id: organization.id,
      name: p.name,
      kind: p.kind,
      document: p.document as Json,
      source_filename: p.filename ?? source,
      sha256: createHash("sha256")
        .update(JSON.stringify(p.document))
        .digest("hex"),
      ratio: p.ratio,
    }));
    const r = await db
      .from("studio_references")
      .upsert(rows, {
        onConflict: "organization_id,sha256",
        ignoreDuplicates: true,
      })
      .select("id");
    if (r.error)
      throw Error(
        "Reference could not be imported. Check the database update and your workspace access.",
      );
    revalidatePath("/dashboard/studio");
    return {
      success:
        r.data?.length === 0
          ? "This reference is already in this workspace."
          : parsed.length === 1
            ? "Private creative reference imported. No model training or media import was performed."
            : `${r.data?.length ?? 0} private references imported; duplicates were skipped. No model weights were trained.`,
    };
  } catch (e) {
    return {
      error:
        e instanceof Error ? e.message : "Could not import this reference.",
    };
  }
}
export async function selectStudioReference(
  _: ActionState,
  f: FormData,
): Promise<ActionState> {
  try {
    const { db, organization, role } = await requireContext();
    if (role !== "owner") throw Error("Workspace owner access required.");
    const raw = String(f.get("reference") ?? "");
    const id = raw ? z.uuid().parse(raw) : null;
    if (id) {
      const r = await db
        .from("studio_references")
        .select("ratio")
        .eq("organization_id", organization.id)
        .eq("id", id)
        .single();
      if (r.error || !r.data.ratio)
        throw Error("Choose an aspect-ratio profile in this workspace.");
    }
    const existing = await db
      .from("studio_preferences")
      .select("organization_id")
      .eq("organization_id", organization.id)
      .maybeSingle();
    if (existing.error) throw Error("Could not load Studio preferences.");
    const r = existing.data
      ? await db
          .from("studio_preferences")
          .update({ creative_reference_id: id })
          .eq("organization_id", organization.id)
      : await db.from("studio_preferences").insert({
          organization_id: organization.id,
          creative_reference_id: id,
        });
    if (r.error) throw Error("Could not select this profile.");
    revalidatePath("/dashboard/studio");
    return {
      success:
        "New-clip aspect-ratio default saved. Existing clips retain their settings.",
    };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Could not select this profile.",
    };
  }
}
