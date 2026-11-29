import { z } from "zod";
import { requireContext } from "@/lib/context";
import { acquireEngine } from "@/lib/studio/engine";
import { localStudioEnabled, studioRequestURL } from "@/lib/studio/policy";
const projects = z
  .array(
    z.object({
      id: z.string().regex(/^[a-f0-9]{32}$/),
      name: z.string().min(1).max(100),
      client: z.string().max(100).default(""),
    }),
  )
  .max(500);
export async function POST(request: Request) {
  const { db, organization, role } = await requireContext();
  if (role !== "owner")
    return Response.json({ error: "Owner access required." }, { status: 403 });
  const url = studioRequestURL(request);
  if (!localStudioEnabled(url.hostname))
    return Response.json(
      { error: "Open the local desktop Studio to sync project names." },
      { status: 409 },
    );
  if (
    request.headers.get("origin") !== url.origin ||
    request.headers.get("x-cut-request") !== "studio"
  )
    return Response.json(
      { error: "Reload Studio before syncing." },
      { status: 403 },
    );
  let release: (() => void) | undefined;
  try {
    const lease = await acquireEngine(
      process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
      organization.id,
    );
    release = lease.release;
    const r = await fetch(`${lease.engine.url}/api/projects`, {
      headers: { "x-cut-session": lease.engine.token },
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) throw Error("Local projects unavailable.");
    const local = projects.parse(await r.json());
    const stored = await db
      .from("studio_projects")
      .select("id,name,client")
      .eq("organization_id", organization.id)
      .limit(1000);
    if (stored.error)
      throw Error("Apply the Studio database migration before syncing.");
    const existing = new Map(stored.data.map((p) => [p.id, p]));
    const changed = local.filter(
      (p) =>
        existing.get(p.id)?.name !== p.name ||
        existing.get(p.id)?.client !== p.client,
    );
    if (changed.length) {
      const saved = await db
        .from("studio_projects")
        .upsert(
          changed.map((p) => ({
            ...p,
            organization_id: organization.id,
            updated_at: new Date().toISOString(),
          })),
        );
      if (saved.error)
        throw Error("Project names could not sync. Check the database update.");
    }
    return Response.json({
      message: `${local.length} project names checked; ${changed.length} updated.`,
    });
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof z.ZodError
            ? "Project sync supports up to 500 valid local projects."
            : e instanceof Error
              ? e.message
              : "Project sync failed.",
      },
      { status: 503 },
    );
  } finally {
    release?.();
  }
}
