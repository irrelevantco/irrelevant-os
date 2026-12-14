import { requireUser } from "@/lib/context";
import { appOrigin } from "@/lib/acquisition/origin";
import { z } from "zod";
import { readDispatchJSON } from "@/lib/acquisition/dispatch-http";
const headers = { "Cache-Control": "no-store" };
export async function GET() {
  try {
    const c = await requireUser(),
      r = await c.db.rpc("operator_sessions", { payload: { op: "list" } });
    if (r.error) throw Error();
    return Response.json(r.data, { headers });
  } catch {
    return Response.json(
      { error: "Sign in to view sessions" },
      { status: 401, headers },
    );
  }
}
export async function POST(r: Request) {
  if (r.headers.get("origin") !== appOrigin(r))
    return new Response("Invalid origin", { status: 403 });
  try {
    const { id } = z.object({ id: z.uuid() }).parse(await readDispatchJSON(r)),
      c = await requireUser(),
      v = await c.db.rpc("operator_sessions", {
        payload: { op: "revoke", id },
      });
    if (v.error) throw Error();
    return Response.json(v.data, { headers });
  } catch {
    return Response.json(
      { error: "Session could not be revoked" },
      { status: 409, headers },
    );
  }
}
