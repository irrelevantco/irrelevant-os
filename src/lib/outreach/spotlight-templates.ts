import { z } from "zod";
// Copy source: attached spotlight-templates.json v1.0.0; dated December 5, 2026 in the Slice 4 prompt.
// Text is preserved verbatim. Template stages are copy metadata, not persisted CRM stages.
export const SPOTLIGHT_TEMPLATE_SOURCE = {
  version: "1.0.0",
  sha256: "4cf6fa0d9a7643003445da1979d108c21e7ca410aaca2d4fae3f53cec73140a2",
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
  .parse([
    {
      body: "Hi {{business_name}} team,\n\nI'm Nathanael with iRRELEVANT CO, based in Corry. I came across {{verified_detail}} and thought a short video about {{specific_idea}} could introduce what you do.\n\nI'd stop by for about 15 minutes and give you one finished video to post for free, whether or not we work together afterward. Would you be interested?\n\nThanks,\nNathanael\niRRELEVANT CO\n{{sender_email}}\n{{postal_address}}\n\nIf you'd prefer no further contact, please reply and let me know.",
      channel: "email",
      id: "spotlight-invite-email",
      name: "Spotlight invite (email)",
      stage: "Invite",
      subject: "A free short video for {{business_name}}?",
      requiresVerifiedDetail: true,
      placeholders: [
        "business_name",
        "postal_address",
        "sender_email",
        "specific_idea",
        "verified_detail",
      ],
    },
    {
      body: "Opening: Hi, is the owner or manager available? I'm with iRRELEVANT OS in Corry. I create short videos highlighting local businesses.\n\nPersonal connection: I came across {{verified_detail}} and thought a short video about {{specific_idea}} could introduce what you do.\n\nOffer: I'd stop by for about 15 minutes and give you one finished video to post for free, whether or not we work together. Would you be interested?\n\nIf yes: What would you most like people to know about your business? Agree on time, place, and what may be filmed. Confirm permission for location, identifiable people, and anything private before filming.",
      channel: "call",
      id: "spotlight-invite-call",
      name: "Spotlight invite (call)",
      stage: "Invite",
      requiresVerifiedDetail: true,
      placeholders: ["specific_idea", "verified_detail"],
    },
    {
      body: "Hi {{contact_name}},\n\nThanks for letting me feature your business. Your video is yours to use either way.\n\nIf you'd like help setting up your page or making it easier for customers to reach you, I offer a one-time setup and an optional content package. Would you like the details?\n\nThanks,\nNathanael\niRRELEVANT CO",
      channel: "email",
      id: "spotlight-followup-after-delivery",
      name: "After the Spotlight (follow-up)",
      stage: "Deliver",
      subject: "Your Spotlight video — yours to use",
      requiresVerifiedDetail: false,
      placeholders: ["contact_name"],
    },
    {
      body: "What's the catch? — There's no purchase requirement. I'd like to introduce my work, and you can use the video even if we don't work together afterward.\n\nWe have marketing help. — That's great. Your team can use the video too, if you'd like it.\n\nWe're busy. — I understand. The visit is about 15 minutes. Would another time be better, or would you rather I leave it there?",
      channel: "call",
      id: "spotlight-objections",
      name: "Objections (call notes)",
      stage: "Invite",
      requiresVerifiedDetail: false,
      placeholders: [],
    },
    {
      body: "Hook: two tabs, one slow/unreachable, one credible and bookable. Problem: owners didn't start a business to be content managers; patchwork site/social/outreach/scheduling lets leads slip through. Pitch: iRRELEVANT CO turns local attention into booked jobs via presence, social, follow-up, and booking — do not promise a new website inside the $500 setup; websites are quoted separately. Close: offer a quick look together, no hard sell, with a specific next step (teardown, audit, or Spotlight video).",
      channel: "in-person",
      id: "pitch-3-minute",
      name: "3-minute pitch (guide)",
      stage: "Invite",
      requiresVerifiedDetail: false,
      placeholders: [],
    },
    {
      body: "Local Presence Setup — $500 one-time: review existing presence and improve or set up one social page; establish one contact or booking route; provide two enquiry-response templates; show you how to use your page and hand over access; one round of corrections included.\n\nAdd on-site content — $250 with setup: filming visit up to one hour within agreed local travel area; three short vertical videos and a caption each, plus one round of revisions; videos are yours to post.\n\nSetup + filming: $750 one-time. New websites, ongoing posting, extra travel, additional filming, and paid outside tools are quoted separately. Account/subscription fees are separate. Payroll and similar operational products are not available yet — do not offer them.\n\nFounding Member conversion (after the free Spotlight video is delivered): the video unlocks a 30-day Founding Member preview (templates, booking/contact route check, social/Google check, one 30-minute check-in, priority filming refresh; no full OS login or automation build). Conversion is the $750 Local Presence Setup paid plus a $250/month retainer locked for 12 months, capped at 6 members, with a testimonial/case-study required to keep the locked rate. Local-scope features only: monthly content pack, monthly check-in, route monitoring, and one video refresh per quarter within one hour of Corry. Member access is not OS access: full OS license, CRM/automation, custom integrations, multi-user/multi-location, and week on-site training stay high-ticket only.",
      channel: "email",
      id: "local-presence-offer",
      name: "Local Presence Offer ($500 + $250 = $750)",
      stage: "Offer",
      subject: "Local Presence Setup — details",
      requiresVerifiedDetail: false,
      placeholders: [],
    },
    {
      body: "A. First enquiry reply: Hi {{contact_name}}, thanks for getting in touch with {{business_name}}. {{answer_sentence}} Would {{proposed_next_step}} work for a quick chat or visit? You can also reach us at {{phone_or_booking_route}}. Thanks, {{owner_name}}\n\nB. Follow-up after no reply: Hi {{contact_name}}, just following up on your enquiry to {{business_name}}. No problem if the timing isn't right — would you like me to {{hold_time_or_send_details_or_close}}? Thanks, {{owner_name}}",
      channel: "email",
      id: "enquiry-response-templates",
      name: "Enquiry-response templates (included in $500 setup)",
      stage: "Offer",
      requiresVerifiedDetail: false,
      placeholders: [
        "answer_sentence",
        "business_name",
        "contact_name",
        "hold_time_or_send_details_or_close",
        "owner_name",
        "phone_or_booking_route",
        "proposed_next_step",
      ],
    },
  ]);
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
