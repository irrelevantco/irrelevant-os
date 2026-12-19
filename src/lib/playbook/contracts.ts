import {
  resolvedText,
  placeholderError,
} from "@/lib/acquisition/draft-validation";
import { z } from "zod";
import { pointSchema, reviewSchema } from "../reviews";
export const playbookPointSchema = pointSchema;
export const playbookCardSchema = z.object({
  lead_id: z.uuid(),
  name: z.string(),
  website: z.string(),
  email: z.string().nullable(),
  review_revision: z.number(),
  draft_updated_at: z.string(),
  job_id: z.uuid().nullable(),
  points: z.array(playbookPointSchema).length(3),
  email_subject: z.string(),
  email_draft: z.string(),
  call_script: z.string(),
  proposal: z.boolean(),
});
export type PlaybookCard = z.infer<typeof playbookCardSchema>;
export const callSchema = z.object({
  lead_id: z.uuid(),
  name: z.string(),
  phone: z.string().nullable(),
  follow_up_date: z.string().nullable(),
  checked: z.boolean(),
  outcome: z.string().nullable(),
  call_script: z.string(),
});
export type PlaybookCall = z.infer<typeof callSchema>;
export const stateSchema = z.object({
  day: z.string(),
  cards: z.array(playbookCardSchema).max(25),
  calls: z.array(callSchema).max(50),
  calls_due: z.number(),
  call_total: z.number(),
  call_page: z.number(),
  jobs: z.object({
    queued: z.number(),
    running: z.number(),
    succeeded: z.number(),
    failed: z.number(),
    total: z.number(),
  }),
  model: z.string(),
  provider: z.string(),
  paused: z.boolean(),
  sending_enabled: z.boolean().default(false),
  local_runtime: z.boolean(),
  sender: z.object({ state: z.string(), sender_email: z.string().nullable() }),
  identity: z.object({ sender_name: z.string(), postal_address: z.string() }),
});
export type PlaybookState = z.infer<typeof stateSchema>;
export const saveSchema = z
  .object({
    lead_id: z.uuid(),
    review_revision: z.number().int().positive(),
    draft_updated_at: z.string(),
    job_id: z.uuid().nullable(),
    points: reviewSchema.shape.points,
    email_subject: z
      .string()
      .trim()
      .min(1)
      .max(160)
      .refine(resolvedText, placeholderError)
      .refine((s) => !/[\r\n]/.test(s)),
    email_draft: z
      .string()
      .trim()
      .min(1)
      .max(12000)
      .refine(resolvedText, placeholderError),
    call_script: z
      .string()
      .trim()
      .min(1)
      .max(6000)
      .refine(resolvedText, placeholderError),
  })
  .strict();
export const OUTCOMES = [
  "No Answer",
  "Left Voicemail",
  "Booked 15-Min Spotlight",
  "Not Interested",
] as const;
export function cardProgress(index: number, total: number) {
  if (!total) return "No cards ready";
  return index >= total
    ? `Reviewed ${total} of ${total}`
    : `Card ${index + 1} of ${total}`;
}
export function telephoneHref(value: string | null) {
  if (!value) return null;
  const number = value.replace(/[\s().-]/g, "");
  return /^\+?[0-9]{7,15}$/.test(number) ? `tel:${number}` : null;
}
export function newYorkDay(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
