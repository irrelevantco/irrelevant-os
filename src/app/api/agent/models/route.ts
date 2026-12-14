import { z } from "zod";
import {
  modelOwner,
  hubRpc,
  saveProvider,
  providerPolish,
  runAssignedDraft,
} from "@/lib/models/server";
import { ollamaHealth } from "@/lib/models/ollama";
import { chatCapabilities } from "@/lib/chat/server";
import { appOrigin } from "@/lib/acquisition/origin";
import { readDispatchJSON } from "@/lib/acquisition/dispatch-http";
import type { Json } from "@/lib/supabase/database.types";
const headers = { "Cache-Control": "private, no-store" };
export async function GET() {
  try {
    const c = await modelOwner();
    return Response.json(await hubRpc(c, { op: "state" }), { headers });
  } catch {
    return Response.json(
      {
        error:
          "Sign in as the workspace owner and apply the Model Hub database update.",
      },
      { status: 403, headers },
    );
  }
}
export async function POST(r: Request) {
  if (r.headers.get("origin") !== appOrigin(r))
    return new Response("Invalid origin", { status: 403 });
  try {
    const c = await modelOwner(),
      v = z.record(z.string(), z.unknown()).parse(await readDispatchJSON(r));
    if (v.op === "save")
      return Response.json(await saveProvider(c, v.connection), { headers });
    if (v.op === "health") {
      if (!(await chatCapabilities()).local)
        throw Error("Test Ollama in the bundled PC app.");
      return Response.json(await ollamaHealth(), { headers });
    }
    if (v.op === "run_batch") {
      if (v.usage_approved !== true)
        throw Error("Approve this provider execution first.");
      return Response.json(await runAssignedDraft(c, r.signal), { headers });
    }
    if (v.op === "polish") {
      const input = z
        .object({
          provider_kind: z.string().max(40),
          prompt: z.string().min(1).max(6000),
          usage_approved: z.literal(true),
        })
        .parse(v);
      return Response.json(
        { text: await providerPolish(c, input.provider_kind, input.prompt) },
        { headers },
      );
    }
    const op = z
      .enum(["state", "settings", "remove", "queue", "revoke_worker"])
      .parse(v.op);
    const payload: Record<string, Json> = { op };
    if (op === "remove")
      payload.provider_kind = z.string().max(40).parse(v.provider_kind);
    if (op === "revoke_worker") payload.id = z.uuid().parse(v.id);
    if (op === "settings")
      Object.assign(
        payload,
        z
          .object({
            batch_provider: z.string().max(40),
            mobile_provider: z.string().max(40),
            headless_8k: z.boolean(),
            muse_manual: z.string().max(6000),
          })
          .parse(v),
      );
    return Response.json(await hubRpc(c, payload), { headers });
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof Error && !e.message.includes("[")
            ? e.message
            : "Connection request unavailable",
      },
      { status: 409, headers },
    );
  }
}
