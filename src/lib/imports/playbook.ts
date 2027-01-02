import { z } from "zod";
import { normalizeName } from "./csv";

const entry = z.object({
  id: z.number().int(),
  business: z.string(),
  city: z.string(),
  email: z.string().nullable(),
  phone: z.string(),
  hot: z.boolean(),
  suppressed: z.boolean(),
  contactEvents: z.array(z.unknown()),
});
const input = z.object({
  leads: z.array(entry),
  doneLeads: z.array(entry),
  scheduled: z.array(z.object({ leadId: z.number().int() })),
});
type Key = {
  name: string;
  location: string;
  email: string | null;
  phone: string | null;
};
function identities(row: Key) {
  const name = normalizeName(row.name);
  const town = normalizeName(row.location);
  const phone = row.phone?.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  const email = row.email?.trim().toLowerCase();
  return [
    name && "name:" + name,
    name && town && "local:" + name + "|" + town,
    phone?.length === 10 && "phone:" + phone,
    email && email.includes("@") && "email:" + email,
  ].filter((s): s is string => !!s);
}

// Candidate overlaps are review flags, never merge instructions. Include archived
// businesses so a deleted or suppressed lead cannot silently re-enter a queue.
export function playbookBatches(data: unknown, existing: Key[]) {
  const hotBatch: number[] = [];
  const standard: number[] = [];
  const held: number[] = [];
  const { leads, doneLeads, scheduled } = input.parse(data);
  const all = [...leads, ...doneLeads];
  const linked = new Set(scheduled.map((s) => s.leadId));
  const ids = new Set(all.map((r) => r.id));
  const portal = new Set(existing.flatMap(identities));
  const keys = all.map((r) => [
    "id:" + r.id,
    ...identities({
      name: r.business,
      location: r.city,
      email: r.email,
      phone: r.phone,
    }),
  ]);
  const counts = new Map<string, number>();
  for (const key of keys.flat()) counts.set(key, (counts.get(key) ?? 0) + 1);
  const report = {
    active: leads.length,
    done: doneLeads.length,
    scheduled: scheduled.length,
    unlinked: scheduled.filter((s) => !ids.has(s.leadId)).length,
    uniqueIds: ids.size,
    portalBusinesses: existing.length,
    historyEvents: 0,
    hot: 0,
    suppressed: 0,
    incomplete: 0,
    fileOverlap: 0,
    portalOverlap: 0,
    hold: 0,
    candidates: 0,
  };
  for (const [i, r] of all.entries()) {
    const overlap = keys[i].some((key) => counts.get(key)! > 1);
    const match = keys[i].some((key) => portal.has(key));
    const missing = !keys[i].some((key) => key.startsWith("local:"));
    report.historyEvents += r.contactEvents.length;
    if (r.hot) report.hot++;
    if (r.suppressed) report.suppressed++;
    if (missing) report.incomplete++;
    if (overlap) report.fileOverlap++;
    if (match) report.portalOverlap++;
    if (
      overlap ||
      match ||
      missing ||
      r.suppressed ||
      i >= leads.length ||
      linked.has(r.id)
    )
      held.push(r.id);
    else if (r.hot) hotBatch.push(r.id);
    else standard.push(r.id);
  }
  report.candidates = standard.length;
  report.hold = held.length + hotBatch.length;
  return {
    standard,
    hotBatch,
    held,
    report: {
      ...report,
      eligibleHot: hotBatch.length,
      remainingHolds: held.length,
    },
  };
}
export function playbookReview(data: unknown, existing: Key[]) {
  return playbookBatches(data, existing).report;
}
