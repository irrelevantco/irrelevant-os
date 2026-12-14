import { z } from "zod";
import { chatOwner } from "@/lib/chat/server";
import { appOrigin } from "@/lib/acquisition/origin";
import { readDispatchJSON } from "@/lib/acquisition/dispatch-http";
import { randomToken, tokenHash, publicAppURL } from "@/lib/models/links";
const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
};
export async function GET() {
  try {
    const c = await chatOwner(),
      r = await c.db.rpc("connection_link_control", {
        org: c.organization.id,
        payload: { op: "list" },
      });
    if (r.error) throw Error();
    return Response.json(r.data, { headers });
  } catch {
    return Response.json(
      { error: "Sign in as the workspace owner" },
      { status: 403, headers },
    );
  }
}
export async function POST(r: Request) {
  if (r.headers.get("origin") !== appOrigin(r))
    return new Response("Invalid origin", { status: 403 });
  try {
    const c = await chatOwner(),
      v = z
        .object({
          op: z.enum(["create", "revoke"]),
          provider_kind: z
            .enum([
              "ollama",
              "local_openai",
              "openai",
              "anthropic",
              "openrouter",
              "custom",
              "gemini",
              "google",
              "chatgpt",
              "paired_pc",
            ])
            .optional(),
          id: z.uuid().optional(),
          desktop_poll_hash: z
            .string()
            .regex(/^[a-f0-9]{64}$/)
            .optional(),
          device_secret_hash: z
            .string()
            .regex(/^[a-f0-9]{64}$/)
            .optional(),
          device_name: z.string().min(1).max(80).optional(),
        })
        .strict()
        .parse(await readDispatchJSON(r));
    const token = v.op === "create" ? randomToken() : null;
    const result = await c.db.rpc("connection_link_control", {
      org: c.organization.id,
      payload: { ...v, ...(token ? { token_hash: tokenHash(token) } : {}) },
    });
    if (result.error) throw Error("Link could not be created or revoked");
    const data = z.record(z.string(), z.unknown()).parse(result.data);
    if (data.error) throw Error(String(data.error));
    return Response.json(
      {
        ...data,
        ...(token ? { url: `${publicAppURL()}/connect/${token}` } : {}),
      },
      { headers },
    );
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "Connection link unavailable" },
      { status: 409, headers },
    );
  }
}
