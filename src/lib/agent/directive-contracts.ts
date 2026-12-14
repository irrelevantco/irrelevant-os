import { z } from "zod";
export const ERIE_DIRECTIVES = `1. **Target Market & Geography:** Prioritize local businesses in Erie, PA and surrounding Erie County communities (trades, home services, restaurants/cafes, local retail, clinics, and independent service providers) that have an active website URL and public phone or email.
2. **3-Point Website Red-Flag Criteria:** Score and highlight leads exhibiting:
  - Missing or buried mobile phone/call-to-action on smaller screens
  - Outdated visual presentation, weak Google Business link flow, or missing recent local work photos
  - Slow/broken contact path or lack of short-form video showcasing real staff/work
3. **Core Offer Rule (Free 15-Min Spotlight Video):** Pitch a no-cost 15-minute on-site Spotlight video to earn trust first. Never pre-produce a Spotlight video before the prospect replies or agrees to a call/visit.
4. **Daily Cadence & Anti-Spam Cap:** Maximum 25 approved 1-to-1 Gmail drafts per morning (8–9 AM batch). Every sent email requires explicit per-card human approval and automatically schedules a follow-up phone call for the next business day (America/New_York, skipping Sunday).
5. **Data & Safety Boundaries:** One unified CRM (no duplicate lead tables); always deduplicate CSV/Playbook imports by canonical domain or normalized name + location; never run legacy 7-day automated drip campaigns.`;
const words = z.array(z.string().trim().min(2).max(80)).min(1).max(24);
export const DEFAULT_AUDIT_CHECKS = [
  "Review needed: on a phone, can a visitor find the phone number and main call-to-action?",
  "Review needed: check presentation, Google Business links and recent local work photos.",
  "Review needed: test the contact path and look for short-form video of real staff or work.",
];
export const memorySchema = z.object({
  body: z.string().trim().min(1).max(12000),
  locations: words,
  industries: words,
  audit_checks: z
    .array(z.string().trim().min(1).max(1000))
    .length(3)
    .default(DEFAULT_AUDIT_CHECKS),
  mode: z.enum(["manual", "automatic_preparation"]),
  daily_limit: z.number().int().min(1).max(25),
  revision: z.number().int().positive(),
});
export type DirectiveMemory = z.infer<typeof memorySchema>;
export const DEFAULT_MEMORY: DirectiveMemory = {
  body: ERIE_DIRECTIVES,
  locations: [
    "Erie PA",
    "Erie County PA",
    "Millcreek PA",
    "Harborcreek PA",
    "Fairview PA",
    "Girard PA",
    "North East PA",
    "Edinboro PA",
    "Corry PA",
    "Waterford PA",
    "Union City PA",
  ],
  industries: [
    "roof",
    "plumb",
    "electrical",
    "contractor",
    "cleaning",
    "home service",
    "restaurant",
    "cafe",
    "retail",
    "clinic",
    "landscap",
    "independent service",
  ],
  mode: "manual",
  audit_checks: DEFAULT_AUDIT_CHECKS,
  daily_limit: 25,
  revision: 1,
};
export const directiveRequest = z.discriminatedUnion("intent", [
  z
    .object({
      intent: z.enum([
        "route",
        "suggest_leads",
        "create_plan",
        "migration_plan",
      ]),
      goal: z.string().trim().max(1000).default(""),
    })
    .strict(),
  z.object({ intent: z.literal("save_memory"), memory: memorySchema }).strict(),
  z.object({ intent: z.enum(["prepare", "auto_prepare"]) }).strict(),
]);
export type DirectiveResult = {
  title: string;
  summary: string;
  steps: string[];
  routes: { label: string; href: string }[];
  leads: {
    id: string;
    name: string;
    score: number;
    reasons: string[];
    href: string;
  }[];
  audit_template: string[];
  memory_revision: number;
};
