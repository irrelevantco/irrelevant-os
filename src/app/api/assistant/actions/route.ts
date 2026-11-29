import { readChatJSON } from "@/lib/chat/http";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { appOrigin } from "@/lib/acquisition/origin";
import {
  chatOwner,
  chatRpc,
  chatFailure,
  privateHeaders,
} from "@/lib/chat/server";
import { actionSchema, actionHref } from "@/lib/chat/contracts";
import { runNext } from "@/lib/agents/worker";
import { engineRpc } from "@/lib/engine/rpc";
export const maxDuration = 300;
export async function POST(request: Request) {
  if (request.headers.get("origin") !== appOrigin(request))
    return new Response("Invalid origin", { status: 403 });
  try {
    const c = await chatOwner();
    const { id } = z
      .object({ id: z.uuid() })
      .strict()
      .parse(await readChatJSON(request));
    const raw = await chatRpc(c, "action_claim", { id });
    const claim = actionSchema
      .extend({ claimed: z.boolean().optional() })
      .parse(raw);
    if (!claim.claimed)
      return Response.json(
        {
          message:
            claim.result ||
            "This action was already started. Check the job queue before trying another action.",
          status: claim.status,
        },
        { headers: privateHeaders },
      );
    let result = "",
      ok = false;
    try {
      if (actionHref(claim))
        throw Error("Open the existing review workflow for this action.");
      if (claim.kind === "run") result = await runNext(c.db, c.organization.id);
      else if (claim.kind === "pause") {
        await engineRpc(c.db, c.organization.id, "pause_campaign");
        const r = await c.db.rpc("stop_agent_jobs", { org: c.organization.id });
        if (r.error) throw r.error;
        result =
          "Preparation and campaigns paused. An already-started provider request may still complete.";
      } else if (claim.kind === "resume") {
        const r = await c.db.rpc("resume_preparation", {
          org: c.organization.id,
        });
        if (r.error) throw r.error;
        result = "Preparation resumed. No automatic-email policy was approved.";
      } else if (claim.kind === "research_audit") {
        await engineRpc(c.db, c.organization.id, "queue_research", {
          lead_id: claim.lead_id!,
          request_key: claim.id,
        });
        result =
          "Public-web review queued, not executed. Existing provider limits apply. Findings still require verification and approval.";
      } else if (
        claim.kind === "research_plan" ||
        claim.kind === "outreach_draft"
      ) {
        const r = await c.db.rpc("enqueue_agent_job", {
          org: c.organization.id,
          job_kind: claim.kind,
          lead: claim.lead_id!,
          request_key: claim.id,
          parameters: {},
        });
        if (r.error) throw r.error;
        result = "Preparation queued, not executed. No email was sent.";
      } else throw Error("Unsupported preparation action.");
      ok = true;
    } catch (e) {
      result =
        e instanceof Error
          ? e.message
          : "Action outcome needs inspection. Review the job queue before trying again.";
    }
    await chatRpc(c, "action_finish", { id, ok, result });
    revalidatePath("/dashboard", "layout");
    return Response.json(
      { message: result, status: ok ? "done" : "error" },
      { status: ok ? 200 : 409, headers: privateHeaders },
    );
  } catch (e) {
    return chatFailure(e);
  }
}
