# PR 7 workspace audit

Updated against main `61ddd28` and the founder login baseline `1d9ff37`. Visual baseline `17e2872` on `feat/neon-staging`, following `a800acb`. This is a limited preview. Keep the production gate closed.

## Entry and provisioning

The original `src/app/login/page.tsx` only selected the invitation portal when stage, database and legacy configuration checks aligned. Otherwise a missing Supabase client sent visitors to `/setup`. Even a working portal session could not satisfy `src/lib/context.ts`. Every existing dashboard route uses `src/app/(workspace)/dashboard/layout.tsx`, which loads Supabase membership, workspace experience, Studio preferences, a blueprint and owner automation settings before rendering the page.

`src/proxy.ts` routes PR entry points to `src/app/portal/page.tsx`. `src/lib/neon/preview.ts` maps a fixed set of views. Unknown dashboard paths, operator access, connection links and legacy callbacks cannot grant access. `src/lib/supabase/config.ts` withholds the legacy client in preview. No user chooses the database, role, account, organization or return origin.

1. The operator checks the isolated preview and the intended staging branch. Keep production Supabase credentials, operator allowlists, live mail, payment and Google credentials out. The four Neon settings are `NEON_DATABASE_URL`, `NEON_DIRECT_DATABASE_URL`, `NEON_AUTH_BASE_URL` and `NEON_AUTH_COOKIE_SECRET`. Render supplies `RENDER` and `IS_PULL_REQUEST`. Set `WEBSITE_STAGE` explicitly for preview operations. See [staging handoff](NEON_STAGING.md) and [website settings](WEBSITE_PORTAL_PREVIEW.md).
2. Verify the 37 migrations and compatibility schema with the direct runner, then repeat. The pooled runtime compares the complete ledger to a source digest in `src/lib/neon/readiness.ts`. The unit test detects drift. This read cannot apply migrations or prove that the direct runner was repeated.
3. The exact PR 7 HTTPS origin was approved for preview only. Use [the founder-first runbook](WEBSITE_PORTAL_PREVIEW.md). Keep registration and OAuth disabled. The operator must approve an individual invitation and create the matching managed identity before sending email. The client never runs setup.
4. `src/lib/neon/auth.ts` uses managed Better Auth. The callback consumes the session verifier. `src/lib/neon/invite.ts` checks verified email, expiry and bound subject, then provisions the account and workspace on first redemption. `src/lib/neon/workspace.ts` checks the active plan and switches to the restricted role through `src/lib/neon/database.ts` before membership, access and CRM operations. Owner writes recheck access. Demo membership is read-only in this UI. Real mailbox delivery, callback cookies, profile transfer and hosted isolation require independent tests.

## Route inventory

Dashboard file paths below are relative to `src/app/(workspace)/dashboard/`. Each original page remains Supabase-backed. Preview links select separate, restricted views at `/portal`.

| Route | Preview coverage | Remaining dependencies |
| --- | --- | --- |
| `/`, `/setup` | PR #7 redirects root to the staged website. Setup routes to the portal | `src/app/page.tsx`, `src/app/setup/page.tsx`. No credentials required. |
| `/login`, `/signup`, `/onboarding` | Invitation entry only | `src/app/{login,signup,onboarding}/page.tsx`, `src/app/actions.ts`, `src/app/auth/{callback,confirm}/route.ts` use Supabase Auth, organization creation and company admission. |
| `/operator` | Unavailable | `src/app/operator/page.tsx`, `src/app/admission-actions.ts`, `src/lib/context.ts` require operator sessions and company admission. A plan never grants platform access. |
| `/dashboard` | Six Command cards, active, qualified and due counts, saved drafts, Studio project count and daily review | `page.tsx`, `src/lib/data.ts`, `src/lib/workspace/data.ts` use CRM summary, blueprint, generated tabs and acquisition metrics. |
| `/dashboard/playbook` | Up to 25 due follow-ups per page | `playbook/page.tsx`, `src/lib/playbook/server.ts` use playbook control, acquisition state, sender and local model capabilities. Full Morning 25, drafting and sending remain outside this path. |
| `/dashboard/leads` | Search, paging, contact details, owner creation, edits to name, industry, location and follow-up, named Trash and restore with stale-write rejection | `leads/page.tsx`, `leads/new/page.tsx`, `leads/[id]/page.tsx`, `src/app/actions.ts`, `src/lib/data.ts` retain detail, research, notes and full editing. |
| `/dashboard/pipeline` | Restricted `pipeline_page` RPC, stage paging and search | `pipeline/page.tsx`, `src/lib/pipeline-data.ts`, `src/components/pipeline-board.tsx` retain interactive board and stage changes. |
| `/dashboard/schedule` | Read-only week with day and week navigation, sales meetings and shifts in UTC | `schedule/page.tsx`, `src/app/studio-actions.ts` use employees, shifts, leads, acquisition state and calendar connection. |
| `/dashboard/studio` | Read-only project list | `studio/page.tsx`, `src/app/studio-reference-actions.ts` use projects, references and separate desktop engine access. |
| `/dashboard/connections`, `/connect/[token]` | Unavailable | `connections/page.tsx`, `src/app/connect/[token]/page.tsx`, `src/lib/acquisition/google.ts` rely on acquisition state, grants and Google runtime. |
| `/dashboard/settings`, `/dashboard/workspace` | Workspace name, role, recovery guidance and existing tab names only | `settings/page.tsx`, `workspace/page.tsx`, `src/lib/creator/data.ts`, `src/lib/workspace/data.ts`, `src/lib/studio/data.ts` use profile, blueprint, preferences, devices and recovery. |

Website capture, demo updates and mock payments retain their existing restricted adapter in `src/lib/website/{preview,rpc}.ts`. Demo provisioning seeds three synthetic leads. Licensed accounts start without those records. Neither path demonstrates survival of the legacy dataset.

## Rail and remaining gaps

The portal uses `src/lib/neon/navigation.ts` to list available and pending tools. A founder with the operator plan and owner role sees Website requests and Operator as pending. These labels grant no additional access. Never expose the private request or account tables through generic workspace ownership.

- Outreach reads draft email and call scripts through active leads. Activity reads audit summaries. Company lists active employees for owners. Workflows offers a manual daily review only.
- Replies, Research, Imports, Agents including advanced workflows, Audits and reports, Creator, Demand, Engine, Growth, Operations and Converter still require their dashboard loaders and actions or desktop integrations. The rail marks them pending.
- Studio has no asset or engine access. Schedule has no booking or shift mutations. Connections and Notifications have no portal management surface. Onboarding shows existing module names only. No new admin privileges, sender, provider grants or blueprint writes are enabled.
- Prioritize a scoped lead timeline and versioned pipeline stage action next, followed by Morning 25 draft approval, calendar writes and the operator review queue. Require distinct founder authorization for cross-account work.

## Trash verification

Owners see Delete lead on each Leads and Playbook business card beside its details. The server checks the business name, explicit confirmation, active workspace and row revision. The existing `change_lead_trash` function verifies ownership again and blocks unsafe transitions. Running jobs, uncertain or sending email, syncing or uncertain calendar entries and future appointments must be resolved first. Trash cancels queued jobs, successful unapproved preparation and queued deliveries. It retains notes, drafts, history and follow-up dates. Restore makes the lead active without restarting cancelled work.

For the opt-in integration test set `TEST_PG_SOCKET` to an absolute Unix socket directory for a **disposable local** PostgreSQL cluster with the preview schema and ledger already installed. Run `npm test`. The test writes fixtures to the local postgres database and leaves them for cluster disposal. It mocks only the session boundary and readiness, runs the application role switch and exercises real policies and functions. Never use a shared database.
