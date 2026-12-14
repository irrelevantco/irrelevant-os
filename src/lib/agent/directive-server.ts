import "server-only";
import { z } from "zod";
import { requireContext } from "../context";
import type { Json } from "../supabase/database.types";
import { contextSchema, nativeProposal } from "./directive-engine";
import { memorySchema } from "./directive-contracts";
export async function directiveOwner() {
  const c = await requireContext();
  if (c.role !== "owner") throw Error("owner_required");
  return c;
}
type Context = Awaited<ReturnType<typeof directiveOwner>>;
export async function directiveRpc(c: Context, payload: Json) {
  const result = await c.db.rpc("directive_control", {
    org: c.organization.id,
    payload,
  });
  if (result.error) throw Error(result.error.message.slice(0, 250));
  return result.data;
}
export async function directiveState(c: Context) {
  return z
    .object({ memory: memorySchema, context: contextSchema })
    .parse(await directiveRpc(c, { op: "context" }));
}
export async function prepareNative(
  c: Context,
  automatic: boolean,
  signal: AbortSignal,
) {
  const queued = z
    .object({ queued: z.number() })
    .parse(
      await directiveRpc(c, { op: automatic ? "auto_prepare" : "prepare" }),
    );
  // Do not consume queued work on an automatic poll outside its allowed window.
  if (automatic && !queued.queued) return { ...queued, prepared: 0 };
  let prepared = 0;
  for (let n = 0; n < 25 && !signal.aborted; n++) {
    const raw = await directiveRpc(c, { op: "claim" });
    if (!raw) break;
    const item = z
      .object({
        job: z.uuid(),
        lease: z.uuid(),
        name: z.string(),
        website: z.string(),
        memory: memorySchema,
      })
      .parse(raw);
    const result = nativeProposal(item.name, item.website, item.memory);
    const finish = await c.db.rpc("playbook_control", {
      org: c.organization.id,
      payload: {
        op: "finish",
        job: item.job,
        lease: item.lease,
        result: result as unknown as Json,
      },
    });
    if (finish.error)
      throw Error(
        "Preparation stopped. Review the current job; no send was attempted.",
      );
    prepared++;
  }
  return { ...queued, prepared };
}
