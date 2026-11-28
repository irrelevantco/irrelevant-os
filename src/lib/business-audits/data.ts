import "server-only";
import { z } from "zod";
import { notFound } from "next/navigation";
import { requireContext } from "@/lib/context";
import { missingDatabaseMigration } from "@/lib/database-failure";
import { auditDocumentSchema, painDocumentSchema } from "./contracts";
export async function insightSummary() {
  const { db, organization, role } = await requireContext();
  if (role !== "owner") return null;
  const result = await db.rpc("business_insight_summary", {
    org: organization.id,
  });
  if (missingDatabaseMigration(result.error)) return { missing: true as const };
  if (result.error) throw Error("Could not load business insight metrics.");
  return z
    .object({
      audits: z.number(),
      approved: z.number(),
      pain_points: z.number(),
      authorized_businesses: z.number(),
      demand: z.array(
        z.object({
          theme: z.string(),
          category: z.string(),
          industry: z.string(),
          region: z.string(),
          businesses: z.number(),
          reports: z.number(),
        }),
      ),
    })
    .parse(result.data);
}
export async function businessAudit(id: string) {
  if (!z.uuid().safeParse(id).success) notFound();
  const { db, organization, role } = await requireContext();
  if (role !== "owner") notFound();
  const result = await db
    .from("business_audits")
    .select("*")
    .eq("organization_id", organization.id)
    .eq("id", id)
    .maybeSingle();
  if (result.error)
    throw Error(
      "Could not load this business audit. Check the database update.",
    );
  if (!result.data) notFound();
  return {
    ...result.data,
    document: auditDocumentSchema.parse(result.data.document),
  };
}
export async function businessPainPoint(id: string) {
  if (!z.uuid().safeParse(id).success) notFound();
  const { db, organization, role } = await requireContext();
  if (role !== "owner") notFound();
  const result = await db
    .from("business_pain_points")
    .select("*")
    .eq("organization_id", organization.id)
    .eq("id", id)
    .maybeSingle();
  if (result.error) throw Error("Could not load this reported problem.");
  if (!result.data) notFound();
  return {
    ...result.data,
    document: painDocumentSchema.parse(result.data.document),
  };
}
export async function insightList(kind: "audit" | "pain", page: number) {
  const { db, organization, role } = await requireContext();
  if (role !== "owner") return { rows: [], count: 0 };
  const start = (page - 1) * 25;
  const query =
    kind === "audit"
      ? db
          .from("business_audits")
          .select(
            "id,lead_id,revision,approved_at,updated_at,lead:leads!inner(business:businesses!inner(name))",
            { count: "exact" },
          )
      : db
          .from("business_pain_points")
          .select(
            "id,lead_id,revision,document,updated_at,lead:leads!inner(business:businesses!inner(name))",
            { count: "exact" },
          );
  const { data, error, count } = await query
    .eq("organization_id", organization.id)
    .order("updated_at", { ascending: false })
    .range(start, start + 24);
  if (error) throw Error("Could not load business insights.");
  return { rows: data ?? [], count: count ?? 0 };
}
