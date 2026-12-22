# PR 7 workspace audit

Visual baseline `17e2872` on `feat/neon-staging`, following `a800acb`. This is a limited preview. Keep the production gate closed.

## Entry and provisioning

The original `src/app/login/page.tsx` only selected the invitation portal when stage, database and legacy configuration checks aligned. Otherwise a missing Supabase client sent visitors to `/setup`. Even a working portal session could not satisfy `src/lib/context.ts`. Every existing dashboard route uses `src/app/(workspace)/dashboard/layout.tsx`, which loads Supabase membership, workspace experience, Studio preferences, a blueprint and owner automation settings before rendering the page.

`src/proxy.ts` routes PR entry points to `src/app/neon/page.tsx`. `src/lib/neon/preview.ts` maps a fixed set of views. Unknown dashboard paths, operator access, connection links and legacy callbacks cannot grant access. `src/lib/supabase/config.ts` withholds the legacy client in preview. No user chooses the database, role, account, organization or return origin.

1. The operator checks the isolated preview and the intended staging branch. Keep production Supabase credentials, operator allowlists, live mail, payment and Google credentials out. The four Neon settings are `NEON_DATABASE_URL`, `NEON_DIRECT_DATABASE_URL`, `NEON_AUTH_BASE_URL` and `NEON_AUTH_COOKIE_SECRET`. Render supplies `RENDER` and `IS_PULL_REQUEST`. Set `WEBSITE_STAGE` explicitly for preview operations. See [staging handoff](NEON_STAGING.md) and [website settings](WEBSITE_PORTAL_PREVIEW.md).
2. Verify the 37 migrations and compatibility schema with the direct runner, then repeat. The pooled runtime compares the complete ledger to a source digest in `src/lib/neon/readiness.ts`. The unit test detects drift. This read cannot apply migrations or prove that the direct runner was repeated.
3. Obtain separate approval for the exact PR 7 HTTPS origin before enabling links. Keep `APP_URL` unset until then. The code pins the PR origin and checks `RENDER_EXTERNAL_URL` when supplied. Only the Auth administrator can establish trust. Configure `WEBSITE_TEST_RECIPIENT` for a synthetic mailbox. Keep registration and OAuth disabled. Ensure the invited identity exists in managed Auth when registration is disabled. Prepare the company, plan and optional matching capture through the existing invitation tool before handing off. No client runs setup.
4. `src/lib/neon/auth.ts` uses managed Better Auth. The callback consumes the session verifier. `src/lib/neon/invite.ts` checks verified email, expiry and bound subject, then provisions the account and workspace on first redemption. `src/lib/neon/workspace.ts` checks the active plan and switches to the restricted role through `src/lib/neon/database.ts` before membership, access and CRM operations. Owner writes recheck access. Demo membership is read-only in this UI. Real mailbox delivery, callback cookies, profile transfer and hosted isolation require independent tests.

## Route inventory

Dashboard file paths below are relative to `src/app/(workspace)/dashboard/`. Each original page remains Supabase-backed. Preview links select separate, restricted views at `/neon`.

| Route | Preview coverage | Remaining dependencies |
| --- | --- | --- |
| `/`, `/setup` | Static landing and preparation message | `src/app/page.tsx`, `src/app/setup/page.tsx`. No credentials required. |
| `/login`, `/signup`, `/onboarding` | Invitation entry only | `src/app/{login,signup,onboarding}/page.tsx`, `src/app/actions.ts`, `src/app/auth/{callback,confirm}/route.ts` use Supabase Auth, organization creation and company admission. |
| `/operator` | Unavailable | `src/app/operator/page.tsx`, `src/app/admission-actions.ts`, `src/lib/context.ts` require operator sessions and company admission. A plan never grants platform access. |
| `/dashboard` | Command cards count active, qualified and due leads | `page.tsx`, `src/lib/data.ts`, `src/lib/workspace/data.ts` use CRM summary, blueprint, generated tabs and acquisition metrics. |
| `/dashboard/playbook` | Up to 25 due follow-ups per page | `playbook/page.tsx`, `src/lib/playbook/server.ts` use playbook control, acquisition state, sender and local model capabilities. Full Morning 25, drafting and sending remain outside this path. |
| `/dashboard/leads` | Search, paging, owner business creation and follow-up dates with stale-write rejection | `leads/page.tsx`, `leads/new/page.tsx`, `leads/[id]/page.tsx`, `src/app/actions.ts`, `src/lib/data.ts` retain detail, research, notes and full editing. |
| `/dashboard/pipeline` | Restricted `pipeline_page` RPC, stage paging and search | `pipeline/page.tsx`, `src/lib/pipeline-data.ts`, `src/components/pipeline-board.tsx` retain interactive board and stage changes. |
| `/dashboard/schedule` | Unavailable | `schedule/page.tsx`, `src/app/studio-actions.ts` use employees, shifts, leads, acquisition state and calendar connection. |
| `/dashboard/studio` | Unavailable | `studio/page.tsx`, `src/app/studio-reference-actions.ts` use projects, references and separate desktop engine access. |
| `/dashboard/connections`, `/connect/[token]` | Unavailable | `connections/page.tsx`, `src/app/connect/[token]/page.tsx`, `src/lib/acquisition/google.ts` rely on acquisition state, grants and Google runtime. |
| `/dashboard/settings`, `/dashboard/workspace` | Unavailable | `settings/page.tsx`, `workspace/page.tsx`, `src/lib/creator/data.ts`, `src/lib/workspace/data.ts`, `src/lib/studio/data.ts` use profile, blueprint, preferences, devices and recovery. |

Website capture, demo updates and mock payments retain their existing restricted adapter in `src/lib/website/{preview,rpc}.ts`. Demo provisioning seeds three synthetic leads. Licensed accounts start without those records. Neither path demonstrates survival of the legacy dataset.

## Next slice

After the hosted gates, port the existing lead detail read and versioned edits through the same restricted transaction. Exercise ownership, expiry, cross-workspace rejection and concurrent edits before connecting the full board. Schedule needs a separate shift adapter and save test. Keep operator privileges, sender connections and recovery separate from client CRM access.
