import { PRODUCT_KNOWLEDGE } from "./knowledge";
import type { ChatContext } from "./context";
import type { z } from "zod";
import type { proposalSchema } from "./contracts";
export function workspaceAnswer(text: string, context: ChatContext) {
  const m = context.metrics;
  const q = text.toLowerCase();
  const lead =
    context.prospects.find((l) =>
      ["Ready for Outreach", "Qualified"].includes(l.status),
    ) ?? context.prospects[0];
  const proposals: z.infer<typeof proposalSchema>[] = [];
  let answer = `As of ${context.observed_at}, this workspace has ${m.active_leads.toLocaleString()} active leads, ${m.qualified.toLocaleString()} qualified/progressing leads, ${m.public_emails.toLocaleString()} with public email recorded and ${m.follow_ups_due.toLocaleString()} follow-ups due. Agreed-meeting scope estimates total $${(m.meeting_value_cents / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}; this is not revenue. Preparation is ${context.agents.paused ? "paused" : "enabled"}.`;
  if (/pause|stop/.test(q)) {
    proposals.push({ kind: "pause", lead_id: null });
    answer +=
      "\n\nUse the action below to pause preparation and campaigns. A provider request already in flight may still finish.";
  } else if (/resume/.test(q)) {
    proposals.push({ kind: "resume", lead_id: null });
    answer += "\n\nResume preparation without authorizing automatic emails.";
  } else if (/run.*(job|queue)|next queued/.test(q)) {
    proposals.push({ kind: "run", lead_id: null });
    answer +=
      "\n\nRun next processes one eligible preparation job under its existing limits. It can call previously approved providers; it does not run the sending engine.";
  } else if (/import|csv|xlsx|convert/.test(q))
    proposals.push({ kind: "imports", lead_id: null });
  else if (/find.*business|discover|generate.*lead/.test(q))
    proposals.push({ kind: "discover", lead_id: null });
  else if (/schedule|meeting|call/.test(q))
    proposals.push({ kind: "meetings", lead_id: null });
  else if (/automation|timing|campaign/.test(q))
    proposals.push({ kind: "automation", lead_id: null });
  else if (/draft|email|outreach/.test(q)) {
    if (lead) {
      proposals.push({ kind: "outreach_draft", lead_id: lead.id });
      answer += `\n\n${lead.business.name} is a candidate from the priority sample. Draft preparation will still check the current approved, sourced review and sender identity. No message is sent by this action.`;
    } else
      answer +=
        "\n\nNo open prospects are in the current sample. Import your list first.";
  } else if (/audit|bottleneck|research|prospect|next/.test(q)) {
    if (lead) {
      proposals.push({
        kind: /audit/.test(q) ? "research_audit" : "research_plan",
        lead_id: lead.id,
      });
      answer += `\n\nStart with ${lead.business.name} (recorded priority ${lead.research_priority ?? "unassigned"}, ${lead.status}). Priority is research metadata, not proof of a weakness or confirmed budget. The context contains at most eight priority prospects; use Research for the full queue.`;
    } else proposals.push({ kind: "imports", lead_id: null });
  }
  const knowledge = PRODUCT_KNOWLEDGE.split("\n")
    .filter((s) =>
      q
        .split(/\W+/)
        .filter((w) => w.length > 4)
        .some((w) => s.toLowerCase().includes(w)),
    )
    .slice(0, 2);
  if (knowledge.length) answer += "\n\n" + knowledge.join("\n\n");
  answer +=
    "\n\nWorkspace guide response: live records plus product knowledge. Connect local Ollama or an explicitly bounded API provider for open-ended AI conversation. No task has been executed by this reply.";
  return { answer, proposals };
}
