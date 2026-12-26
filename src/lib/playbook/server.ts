import { acquisitionSchema } from "../acquisition/state";
import "server-only";
import type { Json } from "../supabase/database.types";
import type { requireContext } from "../context";
import { chatCapabilities } from "../chat/server";
import { googleStatus } from "../acquisition/google";
import { researchBusiness } from "../engine/research";
import { generatePlaybook } from "./generate";
import { stateSchema } from "./contracts";
import { z } from "zod";
export type Context = Awaited<ReturnType<typeof requireContext>>;
export async function playbookRpc(c: Context, payload: Json) {
  const result = await c.db.rpc("playbook_control", {
    org: c.organization.id,
    payload,
  });
  if (result.error) throw Error(result.error.message.slice(0, 350));
  return result.data;
}
export async function playbookState(c: Context, page = 1) {
  const [raw, health, capabilities, acquisition] = await Promise.all([
    playbookRpc(c, { op: "state", call_page: page }),
    googleStatus(c.db, c.organization.id),
    chatCapabilities(),
    c.db.rpc("acquisition_state", { org: c.organization.id }),
  ]);
  return stateSchema.parse({
    ...z.record(z.string(), z.unknown()).parse(raw),
    sender: { state: health.state, sender_email: health.sender_email },
    sending_enabled:
      acquisitionSchema.pick({ settings: true }).safeParse(acquisition.data)
        .data?.settings?.sending_enabled ?? false,
    local_runtime: capabilities.local,
  });
}
export async function processPlaybook(c: Context, signal: AbortSignal) {
  if (!(await chatCapabilities()).local)
    throw Error(
      "Local preparation requires the bundled PC app. Hosted requests can queue work but cannot run your PC model.",
    );
  const raw = await playbookRpc(c, { op: "claim" });
  if (!raw) return { processed: false };
  const item = z
    .object({
      job: z.object({
        id: z.uuid(),
        lease_token: z.uuid(),
        input: z.object({ ai_model: z.string() }),
      }),
      business: z.object({ name: z.string(), website: z.string() }),
    })
    .parse(raw);
  const lease = { job: item.job.id, lease: item.job.lease_token };
  try {
    const research = await researchBusiness(item.business.website);
    const active = z
      .object({ active: z.boolean() })
      .parse(await playbookRpc(c, { op: "active", ...lease }));
    if (!active.active || signal.aborted)
      throw Error(
        "Research was paused or the lead changed; no model request was made.",
      );
    const result = await generatePlaybook(
      research,
      item.business.name,
      item.job.input.ai_model,
      signal,
    );
    await playbookRpc(c, {
      op: "finish",
      ...lease,
      result: result as unknown as Json,
    });
    return { processed: true };
  } catch {
    await playbookRpc(c, {
      op: "finish",
      ...lease,
      error:
        "Local preparation did not finish. Check Ollama, source permissions and job history; no automatic retry or sending was made.",
    }).catch(() => undefined);
    return { processed: true, failed: true };
  }
}
