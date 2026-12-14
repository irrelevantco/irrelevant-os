import { chatCapabilities } from "@/lib/chat/server";
import { hubRpc } from "@/lib/models/server";
import { requireContext } from "@/lib/context";
import { appOrigin } from "@/lib/acquisition/origin";
import { readDispatchJSON } from "@/lib/acquisition/dispatch-http";
import {
  playbookRpc,
  playbookState,
  processPlaybook,
} from "@/lib/playbook/server";
import { saveSchema, OUTCOMES } from "@/lib/playbook/contracts";
import { z } from "zod";
import { revalidatePath } from "next/cache";
export const maxDuration = 180;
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
      error:
        status === 409 &&
        /^(Resume|Choose|Lead|Card|Prepared|Review|Local|Playbook|Research|No follow)/.test(
          message,
        )
          ? message
          : "The Playbook request was not saved. Check access, connection and the database update.",
    },
    { status, headers },
  );
}
async function owner() {
  const c = await requireContext();
  if (c.role !== "owner") throw Error("owner_required");
  return c;
}
export async function GET(request: Request) {
  try {
    const c = await owner();
    const page = z.coerce
      .number()
      .int()
      .min(1)
      .max(10000)
      .parse(new URL(request.url).searchParams.get("call_page") || 1);
    return Response.json(await playbookState(c, page), { headers });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    if (request.headers.get("origin") !== appOrigin(request))
      return Response.json(
        { error: "Invalid origin" },
        { status: 403, headers },
      );
    const c = await owner();
    const body = z
      .record(z.string(), z.unknown())
      .parse(await readDispatchJSON(request));
    const op = z
      .enum(["prepare", "process", "save", "review", "skip", "call", "check"])
      .parse(body.op);
    if (op === "process")
      return Response.json(await processPlaybook(c, request.signal), {
        headers,
      });
    if (op === "prepare") {
      const hub = (await hubRpc(c, { op: "state" })) as {
        workers?: { revoked_at: string | null }[];
      };
      if (
        !(await chatCapabilities()).local ||
        hub.workers?.some((w) => !w.revoked_at)
      ) {
        const queued = (await hubRpc(c, { op: "queue" })) as { queued: number };
        return Response.json({ ...queued, paired: true }, { headers });
      }
    }
    let payload: Record<string, unknown> = { op };
    if (op === "save") payload = { op, ...saveSchema.parse(body.card) };
    else if (op !== "prepare") {
      payload.lead_id = z.uuid().parse(body.lead_id);
      if (op === "review")
        payload.review_revision = z
          .number()
          .int()
          .positive()
          .parse(body.review_revision);
      if (op === "call" || op === "check")
        payload.request_key = z.uuid().parse(body.request_key);
      if (op === "call") payload.outcome = z.enum(OUTCOMES).parse(body.outcome);
      if (op === "check") payload.checked = z.boolean().parse(body.checked);
    }
    const result = await playbookRpc(
      c,
      payload as Parameters<typeof playbookRpc>[1],
    );
    revalidatePath("/dashboard", "layout");
    return Response.json(result, { headers });
  } catch (error) {
    return failure(error);
  }
}
