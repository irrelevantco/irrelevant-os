import { z } from "zod";
import { brandProfileSchema } from "./brand";
export const PRESETS = {
  agency: {
    label: "Agency / growth studio",
    detail: "Prospects, audits, outreach and creative delivery",
    workflow: "agency",
  },
  service: {
    label: "Service business",
    detail: "Employees, planned shifts and customer growth",
    workflow: "company",
  },
  manufacturing: {
    label: "Manufacturing",
    detail: "Production orders, employees and planned shifts",
    workflow: "company",
  },
  staffing: {
    label: "Staffing agency",
    detail: "Applicants, clients, employees and planned shifts",
    workflow: "company",
  },
  creator: {
    label: "Creator",
    detail: "Creative projects, editing and professional identity",
    workflow: "creator",
  },
} as const;
export const presetSchema = z.enum([
  "agency",
  "service",
  "manufacturing",
  "staffing",
  "creator",
]);
export const GOALS = {
  growth: "Find and develop customers",
  production: "Plan production",
  recruiting: "Organize applicants and clients",
  team: "Organize people and shifts",
  content: "Create and edit content",
} as const;
export const TOOL_IDS = [
  "overview",
  "workflows",
  "leads",
  "pipeline",
  "grow",
  "playbook",
  "replies",
  "audits",
  "demand",
  "research",
  "outreach",
  "schedule",
  "studio",
  "agents",
  "engine",
  "company",
  "workspace",
  "imports",
  "converter",
  "connections",
  "activity",
  "settings",
  "creator",
  "people",
  "shifts",
  "payroll",
  "production",
  "applicants",
  "clients",
  "jobs",
] as const;
export type ToolId = (typeof TOOL_IDS)[number];
export const toolSchema = z.enum(TOOL_IDS);
export const GROUP_IDS = [
  "Workspace",
  "Growth",
  "Automation",
  "Workspace tools",
] as const;
const label = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .refine((s) => !/[\p{Cc}\p{Cf}]/u.test(s), "Use a plain display name.");
export const navigationSchema = z.object({
  generated: z.literal(2).optional(),
  items: z
    .array(
      z.object({
        id: toolSchema,
        label: label.optional(),
        visible: z.boolean(),
        pinned: z.boolean(),
        group: z.enum(GROUP_IDS),
      }),
    )
    .max(TOOL_IDS.length)
    .refine(
      (a) => new Set(a.map((i) => i.id)).size === a.length,
      "Each tool must appear once.",
    ),
  groups: z
    .array(z.object({ id: z.enum(GROUP_IDS), label }))
    .length(4)
    .refine(
      (a) => new Set(a.map((i) => i.id)).size === 4,
      "Keep all navigation groups.",
    )
    .refine(
      (a) =>
        new Set(a.map((g) => g.label.toLowerCase())).size === a.length &&
        a.every((g) => g.label.toLowerCase() !== "pinned"),
      "Use a distinct name for each section; Pinned is reserved.",
    ),
});
export const INDUSTRIES = {
  general: "Other local business",
  cleaning: "Cleaning / property care",
  trades: "HVAC, plumbing, roofing or electrical",
  landscaping: "Landscaping / outdoor services",
  food: "Bakery, café, restaurant or food service",
  beauty: "Salon / barber / beauty",
  manufacturing: "Manufacturing",
  staffing: "Staffing",
  agency: "Agency",
  creator: "Creator",
} as const;
const publicLink = z.union([
  z.literal(""),
  z
    .url()
    .max(500)
    .refine((value) => {
      const u = new URL(value);
      return (
        ["https:", "http:"].includes(u.protocol) && !u.username && !u.password
      );
    }, "Use a public http or https link without credentials."),
]);
export const identitySchema = z.object({
  brand: brandProfileSchema.optional(),
  website: publicLink,
  socials: z.array(publicLink).max(5),
  reviewed: z.boolean(),
});
export const blueprintSchema = z.object({
  identity: identitySchema,
  industry: z.enum([
    "general",
    "cleaning",
    "trades",
    "landscaping",
    "food",
    "beauty",
    "manufacturing",
    "staffing",
    "agency",
    "creator",
  ]),
  preset: presetSchema,
  goals: z
    .array(z.enum(["growth", "production", "recruiting", "team", "content"]))
    .min(1)
    .max(5)
    .refine((a) => new Set(a).size === a.length),
  team_size: z.enum(["solo", "2-10", "11-50", "51+"]),
  tips: z.boolean(),
  navigation: navigationSchema,
});
export type Blueprint = z.infer<typeof blueprintSchema>;
export type NavigationConfig = Blueprint["navigation"];
export function goalsForPreset(
  preset: Blueprint["preset"],
): Blueprint["goals"] {
  return preset === "manufacturing"
    ? ["production", "team"]
    : preset === "staffing"
      ? ["recruiting", "team"]
      : preset === "creator"
        ? ["content"]
        : preset === "service"
          ? ["team"]
          : ["growth", "content"];
}
export function defaultNavigation(
  goals: Blueprint["goals"],
  preset: Blueprint["preset"],
): NavigationConfig {
  const growth = goals.includes("growth"),
    team = goals.includes("team"),
    content = goals.includes("content");
  const visible = new Set<ToolId>([
    "overview",
    "workflows",
    "workspace",
    "settings",
    "connections",
    "activity",
    "agents",
  ]);
  if (growth)
    for (const id of [
      "leads",
      "pipeline",
      "grow",
      "playbook",
      "audits",
      "demand",
      "research",
      "outreach",
      "schedule",
      "engine",
      "imports",
      "converter",
    ] as const)
      visible.add(id);
  if (team)
    for (const id of ["people", "shifts", "payroll", "converter"] as const)
      visible.add(id);
  if (content) visible.add("studio");
  if (preset === "creator") visible.add("creator");
  if (preset === "service") visible.add("jobs");
  if (goals.includes("production")) visible.add("production");
  if (goals.includes("recruiting")) {
    visible.add("applicants");
    visible.add("clients");
  }
  const group = (id: ToolId): (typeof GROUP_IDS)[number] =>
    [
      "grow",
      "playbook",
      "audits",
      "demand",
      "research",
      "outreach",
      "schedule",
      "studio",
    ].includes(id)
      ? "Growth"
      : ["agents", "engine"].includes(id)
        ? "Automation"
        : [
              "overview",
              "workflows",
              "leads",
              "pipeline",
              "production",
              "applicants",
              "clients",
              "people",
              "shifts",
              "creator",
              "jobs",
            ].includes(id)
          ? "Workspace"
          : "Workspace tools";
  return {
    items: TOOL_IDS.map((id) => ({
      id,
      visible: visible.has(id),
      pinned:
        ["production", "applicants", "studio"].includes(id) && visible.has(id),
      group: group(id),
    })),
    groups: GROUP_IDS.map((id) => ({ id, label: id })),
  };
}
export const productionSchema = z.object({
  name: z.string().trim().min(1).max(120),
  work_center: z.string().trim().max(100),
  quantity: z.coerce.number().int().min(1).max(10000000),
  due_on: z.iso.date(),
  status: z.enum(["planned", "in_progress", "complete", "cancelled"]),
});
export const applicantSchema = z.object({
  name: z.string().trim().min(1).max(120),
  work_email: z.union([z.email().max(254), z.literal("")]),
  role: z.string().trim().max(100),
  status: z.enum(["new", "contacted", "interview", "placed", "closed"]),
});
export const staffingClientSchema = z.object({
  name: z.string().trim().min(1).max(120),
  contact_email: z.union([z.email().max(254), z.literal("")]),
  status: z.enum(["active", "inactive"]),
});
