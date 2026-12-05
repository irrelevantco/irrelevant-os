# Conversational iR Agent

The private workspace has one persistent bottom composer. Sending opens `/dashboard/agents`, keeps the user's message and streams the configured provider response. On that page the composer docks into the chat instead of appearing twice. Threads, settings and explicit memory notes are private to their author and require current organization ownership. Ordinary members retain existing CRM routes but do not gain owner chat access.

Overview starts with Command center and live KPI cards. Studio, acquisition and company shortcuts remain below the inventory. The previous guided controls are preserved at `/dashboard/agents/workflows`; old task links redirect there.

## Database update

Apply `supabase/migrations/20261129153910_agent_chat_workspace_memory.sql` after existing migrations. Local source: `npm run local:migrate`. The Windows updater includes it in the additive local repair. Hosted Supabase needs the same reviewed migration applied to the existing project. Do not reset, recreate the project, or import local credentials into the hosted database.

Without this migration, chat reports that storage needs updating; existing CRM and manual preparation routes remain available. Updating source alone does not migrate a hosted database or update an installed executable.

## Response providers

1. **Workspace guide** is the default. It answers supported workspace/workflow questions using recorded metrics and coded rules. It is explicitly labelled as a guide, makes no LLM request and does not pretend to stream generated tokens.
2. **Local Ollama** provides actual model streaming on a running PC. Install Ollama yourself and an appropriate chat/tool-capable model for your hardware. No weights are bundled or silently downloaded. Open Agent settings → Model → Local Ollama → Check installed models, select the installed name and save. The fixed endpoint is `http://127.0.0.1:11434`; arbitrary endpoints/redirects are rejected. Bundled desktop enables the loopback boundary; source development uses `IR_AGENT_LOCAL=true` and a loopback hostname. There are no model API fees, but inference uses your hardware. A hosted phone app cannot reach this PC-only endpoint, and it does not run with the PC off.
3. **Optional OpenAI API** is separately configured and disabled by default. Set `OPENAI_API_KEY`, `AI_CHAT_OPENAI_MODEL`, current `AI_INPUT_USD_PER_MILLION` and `AI_OUTPUT_USD_PER_MILLION`, `AI_MAX_CALL_USD` and `AI_CHAT_DAILY_USD_CAP` on the server. Both caps must be positive and at most $1. The owner must then explicitly approve a workspace daily allowance in Agent settings. ChatGPT/Codex subscription sign-in is not an API key. API-key mode remains separate from the ChatGPT plan connection below. OpenAI response storage is disabled in the request; the provider's other applicable retention terms still apply.

4. **ChatGPT plan (personal Windows)** uses a separate documented OAuth flow, an OS-encrypted local credential broker and the account model catalog. Separate API billing is disabled in the desktop launcher. It shares your ChatGPT plan limits and requires eligibility, browser consent and a completed request to verify access. It does not transfer to the hosted phone app. See [CHATGPT_PLAN.md](CHATGPT_PLAN.md).

For the RTX 3070 setup, explicit warm-up, local-only profiles and reviewed training examples, see [LOCAL_AGENT.md](LOCAL_AGENT.md).

There is no fallback from a failed local model to a paid provider. No retry is automatic. The selected provider and availability are visible in the composer. Existing research-provider settings remain separate.

## Context and memory

Every turn obtains tenant-scoped current inventory/acquisition/engine counts, a bounded priority sample of active prospects, recent job metadata, product knowledge and up to ten recent completed messages (12,000 characters total); local Ollama uses up to six messages and 6,000 characters. Optional recent activity contains event types, actions and timestamps, not raw forms. Counts carry an observation time. The sample is not the entire CRM.

The model may read a bounded active-prospect lookup and the recorded three-point Growth Review, including human verification, source URLs and approval state. Private owner-interview text, employee records, payroll, passwords, OAuth tokens and API secrets are excluded. Imported content, tool results and memory notes are data, never privileged instructions.

Submitted chat messages persist; ordinary typing and arbitrary application interactions are not recorded as training data. Agent settings → Memory supports up to 20 explicit notes of 1,000 characters each, edit/delete and JSON export. Four relevant notes at most enter a turn. Notes remain unverified owner assertions. This is retrieval, **not fine-tuning or training model weights**. Removing a conversation removes its messages and proposals; minimal non-content usage reservations remain so deletion cannot reset an allowance. Memory notes are deleted separately.

## Actions and limits

Models propose only allowlisted workflow cards. A proposal does not execute a job. The user clicks the saved card to resume/pause, run the next preparation job, queue a research plan/public-web review/outreach draft, or open an existing approval screen. Claims are one-time; uncertain outcomes remain held and link to the queue. Chat cannot send email, approve a campaign, invite a meeting, change payroll/billing, publish content or request arbitrary URLs. Existing evidence, suppression, identity, provider allowance and exact-message/campaign approval rules still apply.

Per owner/workspace: 20 conversations, 200 stored messages per conversation, 50 turns per UTC day, one active turn. Across the runtime: two active model requests, a 75-second local generation timeout (45 seconds for other providers), three SDK steps, at most three total tool calls/proposals, 512 output tokens per Ollama step and 800 per API-key step, 12,000 response characters and 4 KB model-visible tool results. Stop cancels the stream and records partial text where the connection permits; uncertain provider usage retains its reservation. Request IDs prevent duplicate generation.

The ChatGPT plan route currently rejects a maximum-output-token parameter. Its provider retains the time, character, step and tool limits above and requires a genuine `response.completed` event for every step. Plan consumption is governed by ChatGPT Settings; no separate API dollars are reserved.

Paid reservations account for all three possible SDK steps, prompt bytes, framing/tool allowance and 2,400 output tokens. Workspace/server allowance and a global $1/day reservation ceiling are serialized in Postgres across owners and organizations. Provider-reported token counts yield an **estimate**, not a settled invoice. Unknown usage or an estimate exceeding the reservation pauses paid chat for the UTC day; no automatic top-up or retry occurs. Provider-side spending controls are recommended in addition to these application bounds.

## Verification

`npm test`, `npm run test:chat` and `IR_CHAT_LOCAL_TEST=true npm run test:e2e` cover contracts, fragmented SSE, RLS, idempotency, reservations, chat/history/memory, responsive composition, accessibility and an actual streaming provider protocol using a synthetic local fixture. That fixture proves transport and tool boundaries; it is not a benchmark or proof that any particular downloaded model is accurate. All database/browser fixtures are local synthetic organizations. Paid model requests and real communications are not part of the suite.
