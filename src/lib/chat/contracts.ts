import { z } from "zod";
export const chatGPTConnectionSchema = z.object({
  accounts: z.array(
    z.object({
      id: z.string().regex(/^[a-f0-9]{64}$/),
      email: z.string(),
      client_label: z.string(),
      connected: z.boolean(),
      expires_at: z.number().nullable(),
      notice_pending: z.boolean(),
    }),
  ),
  active_id: z.string().nullable(),
  pending: z.boolean(),
  message: z.string(),
});
export type ChatGPTConnectionState = z.infer<typeof chatGPTConnectionSchema>;
export const actionKinds = [
  "resume",
  "pause",
  "run",
  "research_plan",
  "research_audit",
  "outreach_draft",
  "discover",
  "imports",
  "email",
  "audit",
  "automation",
  "meetings",
] as const;
export const proposalSchema = z.object({
  kind: z.enum(actionKinds),
  lead_id: z.uuid().nullable().default(null),
});
export const actionSchema = proposalSchema.extend({
  id: z.uuid(),
  message_id: z.uuid(),
  lead_name: z.string().nullable().optional(),
  status: z.enum(["proposed", "running", "done", "error"]),
  result: z.string().default(""),
});
export const messageSchema = z.object({
  id: z.uuid(),
  role: z.enum(["user", "assistant"]),
  body: z.string(),
  status: z.enum(["running", "complete", "stopped", "error"]),
  provider: z.string(),
  created_at: z.string(),
});
export const settingsSchema = z.object({
  provider: z
    .enum(["workspace", "ollama", "openai", "chatgpt"])
    .default("workspace"),
  model: z
    .string()
    .max(100)
    .regex(/^[\w./:-]*$/)
    .default(""),
  daily_paid_usd: z.coerce.number().min(0).max(1).default(0),
  use_activity: z.boolean().default(true),
});
export const chatBodySchema = z
  .object({
    request_id: z.uuid(),
    thread_id: z.uuid().nullable(),
    text: z.string().trim().min(1).max(4096),
  })
  .strict();
export const stateSchema = z.object({
  organization_id: z.uuid(),
  thread_id: z.uuid().nullable(),
  settings: settingsSchema,
  messages: z.array(messageSchema),
  actions: z.array(actionSchema),
  threads: z.array(
    z.object({ id: z.uuid(), title: z.string(), updated_at: z.string() }),
  ),
  memories: z.array(
    z.object({ id: z.uuid(), body: z.string(), updated_at: z.string() }),
  ),
  capabilities: z.object({
    local: z.boolean(),
    paid: z.boolean(),
    paid_model: z.string(),
    server_daily_cap: z.number(),
    chatgpt: z.boolean().default(false),
    chatgpt_connected: z.boolean().default(false),
    desktop: z.boolean().default(false),
  }),
});
export type ChatAction = z.infer<typeof actionSchema>;
export type ChatMessage = z.infer<typeof messageSchema>;
export type ChatState = z.infer<typeof stateSchema>;
export type ChatSettings = z.infer<typeof settingsSchema>;
export const ACTION_LABELS: Record<ChatAction["kind"], string> = {
  resume: "Resume free preparation",
  pause: "Pause preparation and campaigns",
  run: "Run next queued preparation job",
  research_plan: "Queue research plan",
  research_audit: "Queue public-web review",
  outreach_draft: "Queue outreach draft",
  discover: "Find businesses",
  imports: "Import my prospects",
  email: "Review exact email and sending approval",
  audit: "Open business audit",
  automation: "Automation and timing",
  meetings: "Replies and meetings",
};
export function actionHref(action: Pick<ChatAction, "kind" | "lead_id">) {
  const lead = action.lead_id;
  if (action.kind === "email" && lead) return `/dashboard/outreach/${lead}`;
  if (action.kind === "audit" && lead)
    return `/dashboard/audits/new?lead=${lead}`;
  const tasks: Partial<Record<ChatAction["kind"], string>> = {
    discover: "discover",
    imports: "imports",
    automation: "automation",
    meetings: "meetings",
  };
  return tasks[action.kind]
    ? `/dashboard/agents/workflows?task=${tasks[action.kind]}`
    : null;
}
export const STARTERS = [
  "Find next prospect",
  "Draft outreach for qualified leads",
  "Audit pipeline bottlenecks",
] as const;
export function boundedCost(
  text: string,
  env: Record<string, string | undefined>,
) {
  const inputRate = Number(env.AI_INPUT_USD_PER_MILLION),
    outputRate = Number(env.AI_OUTPUT_USD_PER_MILLION),
    perCall = Number(env.AI_MAX_CALL_USD),
    daily = Number(env.AI_CHAT_DAILY_USD_CAP);
  if (
    ![inputRate, outputRate, perCall, daily].every(
      (x) => Number.isFinite(x) && x > 0,
    ) ||
    perCall > 1 ||
    daily > 1 ||
    !env.AI_CHAT_OPENAI_MODEL ||
    !env.OPENAI_API_KEY
  )
    throw Error(
      "Paid chat needs an explicit server model, credential, verified pricing and daily/per-call caps of at most $1. No paid fallback was used.",
    );
  // Three bounded SDK steps; reserve UTF-8 byte bounds plus tool/system framing and all output tokens.
  const reserve =
    Math.ceil(
      (((new TextEncoder().encode(text).length + 32768) * 3 * inputRate +
        2400 * outputRate) /
        1e6) *
        1e8,
    ) / 1e8;
  if (reserve > perCall)
    throw Error(
      "This conversation exceeds the per-call allowance. Start a shorter conversation or use local Ollama.",
    );
  return { reserve, inputRate, outputRate, daily };
}
