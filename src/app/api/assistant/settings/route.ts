import { readChatJSON } from "@/lib/chat/http";
import { z } from "zod";
import { appOrigin } from "@/lib/acquisition/origin";
import { settingsSchema } from "@/lib/chat/contracts";
import {
  chatOwner,
  chatCapabilities,
  chatFailure,
  privateHeaders,
  chatRpc,
} from "@/lib/chat/server";
const bodySchema = z.discriminatedUnion("op", [
  settingsSchema.extend({
    op: z.literal("settings"),
    paid_approved: z.boolean().default(false),
  }),
  z.object({
    op: z.literal("memory_save"),
    id: z.uuid().optional(),
    body: z.string().trim().min(1).max(1000),
  }),
  z.object({ op: z.literal("memory_delete"), id: z.uuid() }),
]);
export async function POST(request: Request) {
  if (request.headers.get("origin") !== appOrigin(request))
    return new Response("Invalid origin", { status: 403 });
  try {
    const c = await chatOwner();
    const body = bodySchema.parse(await readChatJSON(request));
    if (body.op === "settings") {
      const cap = await chatCapabilities();
      if (body.provider === "ollama" && !cap.local)
        throw Error("Local models require the bundled PC application.");
      if (body.provider === "ollama" && !body.model)
        throw Error("Enter an installed Ollama model name.");
      if (
        body.provider === "openai" &&
        (!cap.paid ||
          !body.paid_approved ||
          body.daily_paid_usd > cap.server_daily_cap ||
          body.daily_paid_usd <= 0)
      )
        throw Error(
          "Configure server pricing/caps and approve a workspace allowance within the displayed maximum.",
        );
    }
    const { op, ...payload } = body;
    return Response.json(await chatRpc(c, op, payload), {
      headers: privateHeaders,
    });
  } catch (e) {
    return chatFailure(e);
  }
}
