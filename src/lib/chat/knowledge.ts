import { isCompanyDirection } from "./memory-presets";
/** Versioned product knowledge; neither client claims nor private account exports. */
export const PRODUCT_KNOWLEDGE = [
  "Company setup at /dashboard/workspace saves business-specific navigation, pins, order and labels. Manufacturing uses production orders, staffing uses applicants/client records, and local services use service jobs, distinct from CRM leads. These private operational records are not fetched into chat. Optional website admission requires operator-approved domain/email and DNS or meta-tag control proof; operator access is assigned, never chosen in onboarding. Studio creative-reference imports are guidance, not model training. Muse has a manual copy/paste brand brief (source muse_manual) in Model Connections. It is context, not an embedded Muse account or weight training.",
  "Workflows at /dashboard/workflows offers four branches: Leads, Drafts, Content and Growth, plus Company & System Services. Their route buttons navigate only; save form changes separately. Research, drafts and meeting preparation can carry the same selected prospect. Studio Projects/Editor/Tools/Render queue are URL views on the PC, not hosted rendering.",
  "Settings has five expandable categories: PC & models, Workspace identity, Account & access, Phone access and Add a workspace. Change connection in the Windows menu selects an OS app/backend, not a company website. Switch companies inside OS using the workspace switcher. Client website login/sharing is planned, not an available client portal; never expose the private operator dashboard as a public client page.",
  "iRRELEVANT CO: Build your position. The acquisition goal is roughly one $3,000–$10,000 service engagement monthly. Goals and price examples are not verified revenue or client budgets.",
  "CRM leads, businesses, notes, imports, review evidence, pipeline and approvals belong to organizations. A user's preferred workspace does not grant authority.",
  "CSV/XLSX conversion supports preview, mapping, validation and duplicate detection. Imported hypotheses remain unverified. App updates do not add leads automatically or move local databases to hosted accounts.",
  "A Three-Point Growth Review covers Digital Presence, Social Presence and Customer Growth. Sourced verification and human approval precede outreach readiness. A five-category business audit is a different assessment and has a separate report approval.",
  "Preparation creates research plans, research proposals and draft emails. Queuing a job does not run it. A generated draft is not an outbound contact. Follow-ups require a real logged outbound contact and the existing no-reply/time checks.",
  "Email sending requires existing exact-message approval or the separately approved bounded campaign. Suppression, quotas, sender identity, postal address, revision and unknown-outcome rules remain. Chat never sends messages, approves campaigns, edits billing or schedules external invitations.",
  "Open opportunity value is estimated scope tied to actual agreed calls/meetings; it is not revenue, cash, MRR or a signed contract. Never infer agreement from a suggestion or generated draft.",
  "Free OpenStreetMap discovery is bounded and coverage varies. Provider candidates need research/import review. Explee is optional and may charge credits. No automatic top-ups or paid-provider fallback.",
  "CUT is a native Studio module for projects, clips, captions, six media tools and render queues. Media/rendering stays on the PC. Project labels sync. The phone can show CRM, company operations and labels with the PC off; phone-triggered PC rendering is not implemented.",
  "Company mode stores separate employee work records and planned shifts. Payroll is provider setup and planned-schedule exports, not tax calculation, filing, attendance verification, direct deposit, ADP or Kronos replacement.",
  "Creator profiles are private/self-reported. A marketplace, public rankings, payouts, transferable credits and investment products are future work. Do not claim they are live.",
  "Workspace memory retrieves explicit owner notes, submitted conversations and optional recent CRM action metadata. It does not fine-tune model weights or monitor every click/keystroke. Account credentials, OAuth tokens and payroll/employee fields are never fetched into chat context.",
].join("\n");

export function relevantMemories<T extends { body: string }>(
  memories: T[],
  query: string,
): T[] {
  const words = new Set(query.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? []);
  const direction = memories.find((m) => isCompanyDirection(m.body));
  const selected = memories
    .filter((m) => m !== direction)
    .map((memory, index) => ({
      memory,
      index,
      score: [...words].filter((word) =>
        memory.body.toLowerCase().includes(word),
      ).length,
    }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, direction ? 3 : 4)
    .map((x) => x.memory);
  return direction ? [direction, ...selected] : selected;
}
