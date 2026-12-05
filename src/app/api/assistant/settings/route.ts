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
import { chatGPTCall, chatGPTState } from "@/lib/chat/chatgpt";
import { checkLocalModel } from "@/lib/chat/local-policy";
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
      if (body.provider === "chatgpt") {
        if (!cap.chatgpt || !body.model || body.daily_paid_usd !== 0)
          throw Error(
            "ChatGPT plan use requires the updated bundled desktop app, a model and zero API allowance.",
          );
        const connection = await chatGPTState(c);
        if (
          !connection.accounts.some(
            (a) =>
              a.id === connection.active_id && a.connected && !a.notice_pending,
          )
        )
          throw Error(
            "Connect your ChatGPT account and confirm plan usage first.",
          );
        const r = await chatGPTCall(c, "/models", {
          account_id: connection.active_id,
        });
        const catalog = z
          .object({ models: z.array(z.object({ id: z.string() })) })
          .parse(await r.json());
        if (!r.ok || !catalog.models.some((m) => m.id === body.model))
          throw Error("Choose a model available to your ChatGPT account.");
      }
      if (body.provider === "ollama" && !cap.local)
        throw Error("Local models require the bundled PC application.");
      if (body.provider === "ollama" && !body.model)
        throw Error("Enter an installed Ollama model name.");
      if (body.provider === "ollama") await checkLocalModel(body.model);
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
