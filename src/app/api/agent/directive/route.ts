import { z } from "zod";
import { appOrigin } from "@/lib/acquisition/origin";
import { readDispatchJSON } from "@/lib/acquisition/dispatch-http";
import {
  directiveOwner,
  directiveRpc,
  directiveState,
  prepareNative,
} from "@/lib/agent/directive-server";
import {
  directiveRequest,
  memorySchema,
} from "@/lib/agent/directive-contracts";
import { runDirective } from "@/lib/agent/directive-engine";
export const maxDuration = 60;
const headers = { "Cache-Control": "private, no-store" };
function failure(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  const status =
    message === "owner_required"
      ? 403
      : message.startsWith("NEXT_REDIRECT")
        ? 401
        : error instanceof z.ZodError
          ? 400
          : 409;
  return Response.json(
    {
      error: /^(Resume preparation|Memory changed|Preparation stopped)/.test(
        message,
      )
        ? message
        : "Directive request unavailable. Check sign-in, organization access and the database update.",
    },
    { status, headers },
  );
}
export async function GET() {
  try {
    const c = await directiveOwner();
    const memory = z
      .object({ memory: memorySchema })
      .parse(await directiveRpc(c, { op: "memory" }));
    return Response.json(memory, {
      headers,
    });
  } catch (e) {
    return failure(e);
  }
}
export async function POST(request: Request) {
  if (request.headers.get("origin") !== appOrigin(request))
    return Response.json({ error: "Invalid origin" }, { status: 403, headers });
  try {
    const c = await directiveOwner(),
      body = directiveRequest.parse(await readDispatchJSON(request));
    if (body.intent === "save_memory")
      return Response.json(
        await directiveRpc(c, { op: "save", memory: body.memory }),
        { headers },
      );
    if (body.intent === "prepare" || body.intent === "auto_prepare")
      return Response.json(
        await prepareNative(c, body.intent === "auto_prepare", request.signal),
        { headers },
      );
    const state = await directiveState(c);
    if ("goal" in body)
      return Response.json(
        runDirective(body.intent, body.goal, state.memory, state.context),
        { headers },
      );
    throw Error("Unsupported directive");
  } catch (e) {
    return failure(e);
  }
}
