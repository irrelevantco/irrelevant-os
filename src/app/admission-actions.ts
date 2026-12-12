"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/context";
import {
  admissionStateSchema,
  normalizeCompanyDomain,
} from "@/lib/admission/contracts";
import { checkSiteProof, signSiteProof } from "@/lib/admission/proof";
import type { ActionState } from "@/lib/domain";
export async function startSiteVerification(
  _: ActionState,
  f: FormData,
): Promise<ActionState> {
  try {
    const { db } = await requireUser();
    const id = z.uuid().parse(f.get("site"));
    const r = await db.rpc("company_admission", {
      payload: { op: "challenge", id },
    });
    if (r.error) throw Error(r.error.message);
    revalidatePath("/onboarding");
    return { success: "Verification instructions are ready below." };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Could not prepare verification.",
    };
  }
}
export async function verifyCompanyWebsite(
  _: ActionState,
  f: FormData,
): Promise<ActionState> {
  let org: string;
  try {
    const { db, user } = await requireUser();
    const id = z.uuid().parse(f.get("site"));
    const method = z.enum(["dns", "meta"]).parse(f.get("method"));
    const r = await db.rpc("company_admission", { payload: { op: "state" } });
    const state = admissionStateSchema.parse(r.data);
    const site = state.sites.find((s) => s.id === id);
    if (!state.enabled || !site?.challenge)
      throw Error("Prepare verification for an approved website first.");
    const key = process.env.IR_SITE_VERIFICATION_KEY ?? "";
    if (!/^[a-f0-9]{64}$/.test(key))
      throw Error(
        "Website verification must be completed on the configured hosted app. Ask the operator if this service is unavailable.",
      );
    await checkSiteProof(site.domain, site.challenge, method);
    const expires = Math.floor(Date.now() / 1000) + 300;
    const signature = signSiteProof(id, site.challenge, user.id, expires, key);
    const done = await db.rpc("company_admission", {
      payload: { op: "finish", id, expires, signature },
    });
    if (done.error)
      throw Error(
        "Website verification could not be saved. Prepare a current challenge and try again.",
      );
    org = z
      .object({ organization_id: z.uuid() })
      .parse(done.data).organization_id;
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Website verification failed.",
    };
  }
  (await cookies()).set("ir_org", org, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 31536000,
  });
  redirect("/dashboard/workspace?setup=welcome");
}
export async function registerCompanySite(
  _: ActionState,
  f: FormData,
): Promise<ActionState> {
  try {
    const { db } = await requireUser();
    const domain = normalizeCompanyDomain(String(f.get("domain") ?? ""));
    const email = z.email().max(254).parse(f.get("email"));
    const name = z.string().trim().min(2).max(100).parse(f.get("name"));
    const r = await db.rpc("company_admission", {
      payload: { op: "register", domain, email, name },
    });
    if (r.error) throw Error(r.error.message);
    revalidatePath("/operator");
    return {
      success:
        "Website approved for this account email. The company must confirm its email and prove website control before admission.",
    };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Could not approve this website.",
    };
  }
}
