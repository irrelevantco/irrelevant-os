import { z } from "zod";
export const fees = {
  license: [14980, 997],
  launch: [737, 247],
  transfer: [1470, 247],
  operator: [3580, 397],
  portfolio: [7530, 697],
} as const;
const answers = z.strictObject({
  work: z.enum(["multi", "service", "storefront", "creator"]).optional(),
  structure: z
    .array(z.enum(["website", "content", "followup", "payments", "oneoff"]))
    .max(5)
    .refine((a) => new Set(a).size === a.length),
  process: z.enum(["inperson", "handoff", "ongoing", "remote"]).optional(),
  route: z.enum(["demo", "spotlight", "license"]).optional(),
});
export function quote(a: z.infer<typeof answers>) {
  const n =
    a.structure.length +
    Number(a.structure.includes("content")) +
    Number(a.process === "ongoing" || a.process === "inperson");
  const tier =
    a.route === "license"
      ? "license"
      : a.work === "multi"
        ? "portfolio"
        : n >= 5 || (a.process === "ongoing" && n >= 3)
          ? "operator"
          : n >= 3 || (a.process === "inperson" && n >= 2)
            ? "transfer"
            : "launch";
  const [setup, monthly] = fees[tier];
  return { tier, setup, monthly };
}
const field = z
  .string()
  .trim()
  .max(160)
  .regex(/^[^\p{Cc}]*$/u);
export const intake = z
  .strictObject({
    claim: z.enum([
      "Free Spotlight visit",
      "Consult call",
      "License request",
      "iRRELEVANT OS demo walkthrough",
      "Payment / statement review",
      "One-off project",
      "Something else",
    ]),
    business: field,
    name: field.min(1),
    contact: field.refine(
      (s) =>
        z.email().safeParse(s).success ||
        (/^\+?[0-9 ().-]+$/.test(s) && /^\d{7,15}$/.test(s.replace(/\D/g, ""))),
    ),
    town: field,
    preferred: field,
    notes: z
      .string()
      .trim()
      .max(2000)
      .refine((s) => !s.includes("\0")),
    fax: z.literal(""),
    answers,
    recommendation: z
      .strictObject({
        tier: z.enum([
          "launch",
          "transfer",
          "operator",
          "portfolio",
          "license",
        ]),
        setup: z.number(),
        monthly: z.number(),
      })
      .optional(),
  })
  .refine(
    ({ claim, answers }) =>
      (claim === "License request") === (answers.route === "license"),
  )
  .refine(
    ({ claim, preferred, answers: a }) =>
      claim !== "Free Spotlight visit" ||
      !!(preferred && a.work && a.process && a.structure.length),
  )
  .refine(({ answers, recommendation: r }) => {
    if (!r) return true;
    const q = quote(answers);
    return q.tier === r.tier && q.setup === r.setup && q.monthly === r.monthly;
  })
  .transform(
    ({ claim, business, name, contact, town, preferred, notes, answers }) => ({
      claim,
      business,
      name,
      contact,
      town,
      preferred,
      notes,
      answers,
      recommendation: quote(answers),
    }),
  );

export const demoUpdate = z
  .strictObject({
    completed: z
      .strictObject({
        schedule: z.literal(true),
        followup: z.literal(true),
        lead: z.literal(true),
        draft: z.literal(true),
      })
      .optional(),
    profile: z.strictObject({
      workspace: field.min(1),
      modules: z
        .array(
          z.enum([
            "Follow-ups",
            "Leads",
            "Drafts",
            "Schedule",
            "Content",
            "Payments",
            "Website & presence",
            "Social & posting",
          ]),
        )
        .min(1)
        .max(8)
        .refine((a) => new Set(a).size === a.length),
      stage: z.enum(["built", "ranked", "plan", "free"]),
    }),
  })
  .refine(
    ({ profile, completed }) => profile.stage !== "ranked" || !!completed,
  );
