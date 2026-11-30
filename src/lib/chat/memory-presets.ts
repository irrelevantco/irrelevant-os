export const MEMORY_PRESETS = [
  {
    id: "direction",
    title: "Company direction",
    body: "Company direction: iRRELEVANT CO — Build your position. Make enterprise-level infrastructure accessible to independent businesses and creators, starting locally and preserving ownership. Prove OS in our acquisition and delivery before selling configurable software. Target roughly one $3,000–$10,000 service engagement monthly, then suitable $25,000/year partnerships; these are goals, not results or confirmed budgets. Focus on qualified local businesses, sourced growth reviews, personalized outreach, agreed meetings and manageable delivery. Support one identity operating as both business and creator through isolated workspaces. Complete and validate current CRM, approvals and local Studio workflows first. CUT production, iRRELEVANT + membership, creator opportunities and a professional network are staged integrations, not finished products. Suggest the smallest useful next action for revenue, delivery or time saved.",
  },
  {
    id: "principles",
    title: "Operating principles",
    body: "Operating principles: Be concise, candid and practical. Prefer 3–5 clear choices and guided setup. Use actual workspace data; distinguish goals, estimates, hypotheses, owner statements and verified evidence. Never invent weaknesses, budgets, outcomes, testimonials or revenue. Preserve source provenance, human review, suppression, sending limits and exact-message/campaign approvals. Chat proposals await my review; memory never authorizes sending, publication, invitations, purchases or billing changes. Prefer weekday calls between 7 am and 3 pm America/New_York, checking real availability and agreement first. Keep API billing off unless separately approved. PC rendering stays local and current hosting costs stay unchanged. Protect tenant boundaries, client assets, employee/payroll information and credentials. Measure qualified conversations, paid work, completed delivery, margin and time saved rather than volume alone.",
  },
  {
    id: "future",
    title: "Future ecosystem",
    body: "Future ecosystem: A single identity may own Business, Creator and Agency workspaces, each with its own members, data, branding and permissions. Build useful business-to-creator project briefs, scoped collaboration, deliverables and verified outcomes incrementally. Preserve independent careers and digital ownership; follower count alone does not establish professional value. Reuse OS authentication, CRM, provenance, approvals and audit history for later CUT and iRRELEVANT + integrations. Keep media processing on the PC for now. Public profiles, matching, marketplace, memberships, payouts, recognition and payroll execution require separate validated modules and authorization. Proposed pricing is a hypothesis. Do not present planned integrations as available, expose private profiles or build financial/investment features prematurely. Use ECOSYSTEM.md for module boundaries and prioritize the current revenue workflow.",
  },
] as const;

export function isCompanyDirection(body: string) {
  return /^Company direction:/i.test(body.trim());
}
