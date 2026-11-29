import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { chatGPTConnectionSchema } from "./contracts";
import { supabaseConfig } from "@/lib/supabase/config";
import type { WorkspaceContext } from "./context";
export async function chatGPTAvailable() {
  const h = await headers();
  try {
    const host = new URL(`http://${h.get("host")}`).hostname;
    const broker = new URL(process.env.IR_CHATGPT_BROKER_URL || "invalid");
    return (
      process.env.IRRELEVANT_DESKTOP === "true" &&
      ["127.0.0.1", "localhost", "[::1]"].includes(host) &&
      broker.protocol === "http:" &&
      broker.hostname === "127.0.0.1" &&
      broker.pathname === "/" &&
      !broker.username &&
      !broker.password &&
      !broker.search &&
      !broker.hash &&
      Boolean(process.env.IR_CHATGPT_BROKER_TOKEN)
    );
  } catch {
    return false;
  }
}
export async function chatGPTCall(
  c: WorkspaceContext,
  op: string,
  data: Record<string, unknown> = {},
  signal?: AbortSignal,
) {
  if (!(await chatGPTAvailable()))
    throw Error(
      "ChatGPT plan connections require the updated bundled Windows app. Hosted and ordinary browser sessions cannot use this PC credential broker.",
    );
  const scope = createHash("sha256")
    .update(`${supabaseConfig().url}:${c.organization.id}:${c.user.id}`)
    .digest("hex");
  return fetch(`${process.env.IR_CHATGPT_BROKER_URL}${op}`, {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    headers: {
      Authorization: `Bearer ${process.env.IR_CHATGPT_BROKER_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ...data, scope }),
    signal: signal ?? AbortSignal.timeout(12000),
  });
}
export async function chatGPTState(c: WorkspaceContext) {
  const r = await chatGPTCall(c, "/status");
  if (!r.ok)
    throw Error(
      "The desktop ChatGPT credential store is unavailable. OS encryption is required.",
    );
  return chatGPTConnectionSchema.parse(await r.json());
}
