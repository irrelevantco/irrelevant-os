import "server-only";
import { headers } from "next/headers";
import { z } from "zod";
import type { Json } from "@/lib/supabase/database.types";
import { localStudioEnabled } from "@/lib/studio/policy";
import { requireContext } from "@/lib/context";
import { stateSchema } from "./contracts";
import type { WorkspaceContext } from "./context";
import { chatGPTAvailable, chatGPTState } from "./chatgpt";
export async function chatOwner() {
  const c = await requireContext();
  if (c.role !== "owner") throw Error("Workspace owner required");
  return c;
}
export async function chatRpc(
  c: WorkspaceContext,
  op: string,
  values: Record<string, Json | undefined> = {},
) {
  const r = await c.db.rpc("agent_chat_control", {
    org: c.organization.id,
    payload: { ...values, op },
  });
  if (r.error) {
    if (["PGRST202", "42P01", "42883"].includes(r.error.code))
      throw Error(
        "Chat needs the database update. Existing CRM workflows remain available.",
      );
    throw Error(r.error.message.slice(0, 400));
  }
  return r.data;
}
export async function chatCapabilities() {
  const h = await headers();
  let hostname = "";
  try {
    hostname = new URL(`http://${h.get("host") ?? "invalid"}`).hostname;
  } catch {}
  const cap = Number(process.env.AI_CHAT_DAILY_USD_CAP);
  return {
    desktop:
      process.env.IRRELEVANT_DESKTOP === "true" &&
      ["127.0.0.1", "localhost", "[::1]"].includes(hostname),
    chatgpt: await chatGPTAvailable(),
    local:
      localStudioEnabled(hostname) ||
      localStudioEnabled(hostname, {
        IR_STUDIO_LOCAL: process.env.IR_AGENT_LOCAL,
      }),
    paid: Boolean(
      process.env.OPENAI_API_KEY &&
      process.env.AI_CHAT_OPENAI_MODEL &&
      cap > 0 &&
      cap <= 1 &&
      Number(process.env.AI_MAX_CALL_USD) > 0 &&
      Number(process.env.AI_MAX_CALL_USD) <= 1 &&
      Number(process.env.AI_INPUT_USD_PER_MILLION) > 0 &&
      Number(process.env.AI_OUTPUT_USD_PER_MILLION) > 0,
    ),
    paid_model: process.env.AI_CHAT_OPENAI_MODEL ?? "",
    server_daily_cap: Number.isFinite(cap) && cap > 0 && cap <= 1 ? cap : 0,
  };
}
export async function chatState(c: WorkspaceContext, thread?: string | null) {
  const data = z
    .record(z.string(), z.unknown())
    .parse(await chatRpc(c, "state", thread ? { thread_id: thread } : {}));
  const capabilities = await chatCapabilities();
  const connection = capabilities.chatgpt
    ? await chatGPTState(c).catch(() => null)
    : null;
  return stateSchema.parse({
    ...data,
    organization_id: c.organization.id,
    capabilities: {
      ...capabilities,
      chatgpt_connected: Boolean(
        connection?.accounts.some(
          (a) => a.id === connection.active_id && a.connected,
        ),
      ),
    },
  });
}
export const privateHeaders = { "Cache-Control": "private, no-store" };
export function chatFailure(e: unknown, status = 400) {
  const message =
    e instanceof Error ? e.message : "The agent request could not finish.";
  return Response.json(
    {
      error: message.startsWith("NEXT_REDIRECT")
        ? "Sign in to use the agent."
        : message,
    },
    {
      status: message.startsWith("NEXT_REDIRECT")
        ? 401
        : message === "Workspace owner required"
          ? 403
          : status,
      headers: privateHeaders,
    },
  );
}
