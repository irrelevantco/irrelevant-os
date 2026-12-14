import { z } from "zod";
import { telephoneHref } from "../playbook/contracts";
import { PILLARS } from "../reviews";
import {
  type DirectiveMemory,
  type DirectiveResult,
  DEFAULT_AUDIT_CHECKS,
} from "./directive-contracts";
export const candidateSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  industry: z.string(),
  location: z.string(),
  website: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  verified_observations: z.array(z.string()).max(3).default([]),
});
export const contextSchema = z.object({
  day: z.string(),
  uncontacted: z.number(),
  due: z.number(),
  ready: z.number(),
  sent_today: z.number(),
  job_allowance: z.number(),
  candidates: z.array(candidateSchema).max(200),
});
export type DirectiveContext = z.infer<typeof contextSchema>;
const clean = (v: string) =>
  v
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
export function recordedWebsite(value: string) {
  try {
    const u = new URL(value);
    return (
      /^https?:$/.test(u.protocol) &&
      !u.username &&
      !u.password &&
      u.hostname.includes(".")
    );
  } catch {
    return false;
  }
}
export const AUDIT_TEMPLATE = DEFAULT_AUDIT_CHECKS;
function filters(goal: string, memory: DirectiveMemory) {
  const location =
    memory.locations.find((v) =>
      clean(goal).includes(clean(v).replace(/ pa$/, "")),
    ) || "";
  const industry = /roof/i.test(goal)
    ? "roof"
    : /plumb/i.test(goal)
      ? "plumb"
      : /clean/i.test(goal)
        ? "clean"
        : /restaur|cafe/i.test(goal)
          ? "restaurant"
          : memory.industries.find((v) => clean(goal).includes(clean(v))) || "";
  return { location, industry };
}
export function rankLeads(
  context: DirectiveContext,
  memory: DirectiveMemory,
  goal = "",
) {
  const wanted = filters(goal, memory);
  return context.candidates
    .filter(
      (c) =>
        recordedWebsite(c.website) &&
        (z.email().safeParse(c.email).success || telephoneHref(c.phone)),
    )
    .filter(
      (c) =>
        !wanted.industry || clean(c.industry).includes(clean(wanted.industry)),
    )
    .filter(
      (c) =>
        !wanted.location || clean(c.location).includes(clean(wanted.location)),
    )
    .map((c) => {
      const reasons = [
        "Website URL recorded; activity and quality still need a manual check.",
      ];
      let score = 1;
      if (memory.locations.some((v) => clean(c.location).includes(clean(v)))) {
        score += 40;
        reasons.push("Matches your saved local service area.");
      }
      if (memory.industries.some((v) => clean(c.industry).includes(clean(v)))) {
        score += 20;
        reasons.push("Matches an industry in your Memory Asset.");
      }
      if (z.email().safeParse(c.email).success) {
        score += 5;
        reasons.push("Public email recorded.");
      }
      if (telephoneHref(c.phone)) {
        score += 5;
        reasons.push("Phone number recorded.");
      }
      for (const [i, check] of memory.audit_checks.entries()) {
        const words = (clean(check).match(/[a-z]{4,}/g) || []).filter(
          (w) =>
            !new Set([
              "review",
              "needed",
              "check",
              "test",
              "find",
              "visitor",
              "main",
              "look",
              "short",
              "form",
              "recent",
              "real",
              "work",
              "staff",
            ]).has(w),
        );
        if (/phone|call.to.action|mobile/i.test(check))
          words.push("mobile", "cta");
        if (
          c.verified_observations.some(
            (v) =>
              /missing|buried|outdated|weak|slow|broken|lack/i.test(v) &&
              !/not (missing|buried|outdated|weak|slow|broken)/i.test(v) &&
              words.some((w) => clean(v).includes(w)),
          )
        ) {
          score += 10;
          reasons.push(
            `Saved verified audit matches check ${i + 1}. Recheck its source before use.`,
          );
        }
      }
      return {
        id: c.id,
        name: c.name,
        score,
        reasons,
        href: `/dashboard/leads/${c.id}`,
      };
    })
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, 10);
}
export function runDirective(
  intent: "route" | "suggest_leads" | "create_plan" | "migration_plan",
  goal: string,
  memory: DirectiveMemory,
  context: DirectiveContext,
): DirectiveResult {
  const f = filters(goal, memory),
    query = new URLSearchParams();
  if (f.industry) query.set("industry", f.industry);
  if (f.location) query.set("location", f.location);
  const leadsHref = `/dashboard/leads${query.size ? "?" + query : ""}`;
  const calls = /call|follow.up|voicemail/i.test(goal);
  const content = /content|edit|studio|caption|video production/i.test(goal);
  const drafts = /pitch|email|spotlight|draft/i.test(goal);
  const route = calls
    ? { label: "Open today's calls", href: "/dashboard/playbook?tab=calls" }
    : content
      ? { label: "Open Content", href: "/dashboard/studio?view=projects" }
      : drafts
        ? { label: "Review morning drafts", href: "/dashboard/playbook" }
        : { label: "Open matching leads", href: leadsHref };
  const base: DirectiveResult = {
    title: "Your next step",
    summary: `Native workspace guide · ${context.day} in New York. No model, website, send or system command was invoked.`,
    steps: [],
    routes: [route],
    leads: [],
    audit_template: memory.audit_checks,
    memory_revision: memory.revision,
  };
  if (intent === "route") {
    base.steps = [
      "Open the suggested tool. Filters are applied only when supported by that tool.",
      "Review and save there; a route suggestion does not execute work.",
    ];
    if (drafts && query.size)
      base.routes.push({
        label: "Review filtered prospects first",
        href: leadsHref,
      });
  }
  if (intent === "suggest_leads") {
    base.title = "Prospects matching your saved rules";
    base.leads = rankLeads(context, memory, goal);
    base.summary += ` Ranked at most 200 eligible records; ${context.uncontacted} eligible uncontacted leads in the workspace. No red flag is inferred from appearance or age alone.`;
    base.routes = [{ label: "Open filtered leads", href: leadsHref }];
  }
  if (intent === "create_plan") {
    base.title = "A practical Spotlight plan";
    const n = Math.min(
      memory.daily_limit,
      context.uncontacted,
      context.job_allowance,
      Math.max(0, memory.daily_limit - context.sent_today),
    );
    base.steps = [
      `Today: ${context.ready} drafts ready and ${context.due} calls due.`,
      `Between 8–9 AM Eastern, prepare up to ${n} new invitations within your ${memory.daily_limit}/day limit.`,
      ...memory.audit_checks,
      "Save each audit as unverified until you personally check its sources.",
      "Offer a no-cost 15-minute on-site Spotlight visit. Produce nothing before agreement.",
      "Approve the exact saved recipient, subject, full message and verified sender one card at a time.",
      "After Gmail confirms a send, call on the next Monday–Friday date in America/New_York. Holidays are not modeled.",
      "Keep corrections in Memory & Directives; notes do not train model weights.",
    ];
    base.routes = [
      { label: "Open Playbook", href: "/dashboard/playbook" },
      { label: "Open calls", href: "/dashboard/playbook?tab=calls" },
    ];
  }
  if (intent === "migration_plan") {
    base.title = "Read-only import / migration checklist";
    base.steps = [
      "Export a backup and confirm the destination organization.",
      "Preview the CSV in Imports; map website, business name and location.",
      "Use a canonical website domain, or normalized business name + location when no domain exists, to identify duplicates.",
      "Review collisions before committing through the existing CRM import. Never create a second lead store.",
      "For schema work, inspect existing columns and migration history; propose an additive migration in staging.",
      "Review RLS, preservation of records and rollback compatibility before any production change.",
      "This checklist executes no SQL, file access, shell commands, imports or deletions.",
    ];
    base.routes = [{ label: "Preview an import", href: "/dashboard/imports" }];
  }
  return base;
}
export function nativeProposal(
  name: string,
  website: string,
  memory: DirectiveMemory,
) {
  return {
    points: PILLARS.map((pillar, i) => ({
      pillar,
      observation: `Review needed: ${memory.audit_checks[i].replace(/^Review needed:\s*/i, "")}`,
      recommendation:
        "Inspect this yourself and replace the review prompt with a sourced observation before marking verified.",
      source_url: website,
      verification_status: "unverified",
      confidence: "unknown",
      last_researched_date: null,
    })),
    email_subject: `A free 15-minute Spotlight for ${name}`.slice(0, 160),
    email_draft: `Hi ${name} team,\n\nWe would like to offer a no-cost, 15-minute on-site Spotlight video introducing your team and real work to local customers. Would you be open to a short call to agree on a useful focus, permission and timing?\n\nNothing will be filmed or produced before you agree. There is no purchase required.`,
    memory_revision: memory.revision,
  };
}
