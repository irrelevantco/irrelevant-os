import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { nativeDraft, BATCH_MODEL } from "@/lib/models/ollama";
import { nativeProposal } from "@/lib/agent/directive-core";
import { memorySchema } from "@/lib/agent/directive-contracts";
import { researchBusiness } from "@/lib/engine/research";
import { readDispatchJSON } from "@/lib/acquisition/dispatch-http";
export const maxDuration = 180;
export async function POST(r: Request) {
  const key = process.env.IR_WORKER_EXECUTOR_TOKEN || "",
    supplied = r.headers.get("authorization")?.replace(/^Bearer /, "") || "";
  if (
    process.env.IRRELEVANT_DESKTOP !== "true" ||
    !key ||
    key.length !== supplied.length ||
    !timingSafeEqual(Buffer.from(key), Buffer.from(supplied)) ||
    new URL(r.url).hostname !== "127.0.0.1"
  )
    return new Response("Unavailable", { status: 401 });
  try {
    const v = z
      .object({
        version: z.literal(1),
        name: z.string().max(500),
        website: z.url().max(2000),
        context: z.union([z.literal(4096), z.literal(8192)]),
        memory: memorySchema,
        brand_brief: z.string().max(6000).default(""),
      })
      .parse(await readDispatchJSON(r));
    const signal = AbortSignal.any([r.signal, AbortSignal.timeout(165000)]),
      research = await researchBusiness(v.website);
    if (!research.pages.length || research.pages.some((p) => p.noAI))
      throw Error("Sources not available for model preparation");
    const base = nativeProposal(v.name, v.website, v.memory);
    const text = await nativeDraft(
      BATCH_MODEL,
      JSON.stringify({
        business: v.name,
        muse_manual: v.brand_brief.slice(0, 1000),
        memory: v.memory.body.slice(0, 2600),
        sources: research.pages
          .slice(0, 2)
          .map((p) => ({ url: p.url, text: p.excerpt.slice(0, 1000) })),
        request:
          "Return email_subject (max 160 characters), email_draft (max 110 words): offer a free 15-minute on-site Spotlight visit, ask permission first. Do not invent weaknesses, staff details or a completed video.",
      }),
      signal,
      v.context,
    );
    const draft = z
      .object({
        email_subject: z.string().min(1).max(160),
        email_draft: z.string().min(1).max(4000),
      })
      .parse(JSON.parse(text));
    return Response.json(
      { result: { ...base, ...draft, provider: "ollama", model: BATCH_MODEL } },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      {
        error:
          "Local preparation did not finish. Review the task; no automatic retry.",
      },
      { status: 409 },
    );
  }
}
