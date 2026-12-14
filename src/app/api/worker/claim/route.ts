import { createClient } from "@supabase/supabase-js";
import { supabaseConfig } from "@/lib/supabase/config";
import { z } from "zod";
import { readDispatchJSON } from "@/lib/acquisition/dispatch-http";
const headers = { "Cache-Control": "private, no-store" };
export async function POST(r: Request) {
  const secret = r.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!secret || !/^[A-Za-z0-9_-]{43,128}$/.test(secret))
    return Response.json(
      { error: "Worker authorization required" },
      { status: 401, headers },
    );
  try {
    const v = z
      .object({
        op: z.enum(["claim", "heartbeat", "finish"]),
        id: z.uuid().optional(),
        lease: z.uuid().optional(),
        result: z.unknown().optional(),
        error: z.string().max(500).optional(),
      })
      .strict()
      .parse(await readDispatchJSON(r));
    const { url, key } = supabaseConfig();
    if (!url || !key) throw Error("Backend unavailable");
    const db = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await db.rpc("worker_exchange", {
      credential: secret,
      payload: v,
    });
    if (error)
      return Response.json(
        {
          error:
            error.code === "28000"
              ? "Worker revoked or not paired"
              : "Task not accepted; no automatic retry",
        },
        { status: error.code === "28000" ? 401 : 409, headers },
      );
    return Response.json(data, { headers });
  } catch {
    return Response.json(
      { error: "Invalid worker request" },
      { status: 400, headers },
    );
  }
}
