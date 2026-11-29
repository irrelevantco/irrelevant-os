import { z } from "zod";
import { CREATOR_FIELDS, WORKSPACE_KINDS } from "./fields";
export const workspaceKindSchema = z.enum(WORKSPACE_KINDS);
export type ProfileTextKey = (typeof CREATOR_FIELDS)[number]["key"];
const textShape = Object.fromEntries(
  CREATOR_FIELDS.map((f) => [
    f.key,
    z
      .string()
      .trim()
      .min(f.key === "display_name" ? 2 : 0)
      .max(f.limit),
  ]),
) as Record<ProfileTextKey, z.ZodString>;
export const creatorLinkSchema = z
  .url()
  .max(2048)
  .refine((v) => {
    try {
      const u = new URL(v);
      return (
        ["http:", "https:"].includes(u.protocol) && !u.username && !u.password
      );
    } catch {
      return false;
    }
  }, "Use HTTP/HTTPS links without credentials.");
export const creatorProfileSchema = z
  .object({
    ...textShape,
    visibility: z.literal("private"),
    claims_status: z.literal("self_reported"),
    availability: z.enum([
      "unspecified",
      "available",
      "limited",
      "unavailable",
    ]),
    work_mode: z.enum(["unspecified", "remote", "in_person", "hybrid"]),
    website: creatorLinkSchema.nullable(),
    portfolio_links: z.array(creatorLinkSchema).max(10),
    monthly_income_goal_cents: z
      .number()
      .int()
      .min(0)
      .max(100_000_000)
      .nullable(),
    weekly_hours: z.number().min(0).max(168).nullable(),
    milestone_due_on: z.union([z.literal(""), z.iso.date()]),
    milestone_status: z.enum(["planned", "in_progress", "completed"]),
  })
  .strict()
  .superRefine((d, c) => {
    if (d.milestone_status !== "planned" && d.next_milestone.length < 10)
      c.addIssue({
        code: "custom",
        message: "Describe the milestone before tracking its progress.",
      });
  });
export type CreatorProfile = z.infer<typeof creatorProfileSchema>;
export function emptyCreatorProfile(): CreatorProfile {
  return {
    ...(Object.fromEntries(CREATOR_FIELDS.map((f) => [f.key, ""])) as Record<
      ProfileTextKey,
      string
    >),
    visibility: "private",
    claims_status: "self_reported",
    availability: "unspecified",
    work_mode: "unspecified",
    website: null,
    portfolio_links: [],
    monthly_income_goal_cents: null,
    weekly_hours: null,
    milestone_due_on: "",
    milestone_status: "planned",
  };
}
export function goalCents(value: string) {
  if (!value.trim()) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(value.trim()))
    throw Error("Use dollars with at most two decimal places.");
  return Math.round(Number(value.trim()) * 100);
}
export function profileExport(
  profile: CreatorProfile,
  revision: number,
  workspace: { id: string; name: string },
) {
  return {
    schema_version: 1,
    exported_at: new Date().toISOString(),
    workspace,
    revision,
    profile: creatorProfileSchema.parse(profile),
  };
}
