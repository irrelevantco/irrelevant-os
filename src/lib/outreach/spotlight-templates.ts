import { z } from "zod";
import pack from "../../../data/spotlight/spotlight-templates.json";
export const SPOTLIGHT_TEMPLATE_SOURCE = {
  version: pack.version,
  sha256: "412ade325e93e7105a1deddfde2e091e19b7f647ef7b061e6627bfaad442cf76",
} as const;
const ids = [
  "spotlight-invite-email",
  "spotlight-invite-call",
  "spotlight-followup-after-delivery",
  "spotlight-objections",
  "pitch-3-minute",
  "local-presence-offer",
  "enquiry-response-templates",
] as const;
export function templatePlaceholders(text: string) {
  return [
    ...new Set([...text.matchAll(/\{\{([a-z_]+)\}\}/g)].map((m) => m[1])),
  ].sort();
}
export const spotlightTemplateSchema = z
  .object({
    id: z.enum(ids),
    name: z.string().min(1),
    channel: z.enum(["email", "call", "in-person"]),
    stage: z.enum(["Invite", "Deliver", "Offer"]),
    subject: z.string().optional(),
    body: z.string().min(1).max(12000),
    requiresVerifiedDetail: z.boolean(),
    placeholders: z.array(z.string().regex(/^[a-z_]+$/)).max(30),
  })
  .strict()
  .refine(
    (t) =>
      JSON.stringify([...t.placeholders].sort()) ===
      JSON.stringify(templatePlaceholders((t.subject ?? "") + "\n" + t.body)),
    "Placeholder list must match the supplied copy exactly.",
  );
export type SpotlightTemplate = z.infer<typeof spotlightTemplateSchema>;
export const SPOTLIGHT_TEMPLATES = z
  .array(spotlightTemplateSchema)
  .length(7)
  .refine(
    (rows) => new Set(rows.map((r) => r.id)).size === 7,
    "Each supplied template must appear once.",
  )
  .parse(
    pack.templates.map(({ requires_verified_detail, ...t }) => ({
      ...t,
      subject: t.subject ?? undefined,
      requiresVerifiedDetail: requires_verified_detail,
      placeholders: templatePlaceholders((t.subject ?? "") + "\n" + t.body),
    })),
  );
export function renderSpotlightTemplate(
  template: SpotlightTemplate,
  values: Record<string, string | undefined>,
) {
  const checked = spotlightTemplateSchema.parse(template);
  const supplied = z
    .record(z.string(), z.string().max(3000).optional())
    .parse(values);
  if (
    checked.requiresVerifiedDetail &&
    (!supplied.verified_detail?.trim() ||
      supplied.verified_detail.includes("{{"))
  )
    throw Error(
      "Choose a verified, source-backed observation. An unverified hypothesis cannot replace it.",
    );
  const render = (text: string) =>
    text.replace(
      /\{\{([a-z_]+)\}\}/g,
      (token, key: string) => supplied[key]?.trim() || token,
    );
  // Missing ordinary values stay visibly unresolved in the draft; never invent identity or facts.
  const body = render(checked.body);
  if (body.length > (checked.channel === "email" ? 12000 : 6000))
    throw Error(
      "Rendered template is too long for this draft field. Shorten the supplied values before copying.",
    );
  return {
    subject:
      checked.subject === undefined ? undefined : render(checked.subject),
    body,
  };
}
