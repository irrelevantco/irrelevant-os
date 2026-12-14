import { createClient } from "@supabase/supabase-js";
import { supabaseConfig } from "@/lib/supabase/config";
import { tokenHash } from "@/lib/models/links";
import { readDispatchJSON } from "@/lib/acquisition/dispatch-http";
import { z } from "zod";
export async function POST(r: Request) {
  try {
    const { poll } = z
        .object({ poll: z.string().max(100) })
        .strict()
        .parse(await readDispatchJSON(r)),
      { url, key } = supabaseConfig();
    if (!url || !key) throw Error();
    tokenHash(poll);
    const db = createClient(url, key, { auth: { persistSession: false } }),
      result = await db.rpc("desktop_pair_status", {
        challenge: poll,
      });
    if (result.error) throw Error();
    return Response.json(result.data || { approved: false }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json({ error: "Pairing unavailable" }, { status: 401 });
  }
}
