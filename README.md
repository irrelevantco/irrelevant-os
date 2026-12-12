# iRRELEVANT OS

Company-specific guided onboarding, private creative references and optional operator-approved website admission: [setup and deployment](docs/COMPANY_ONBOARDING.md). This development increment requires its additive migrations; customer registration remains closed until explicitly configured.

Latest interface refinement: [0.7.5 guided paths and glass interface](docs/GUIDED_WORKFLOWS.md). Start in **Workflows** for a short route through existing tools. [Client-portal boundary](docs/CLIENT_PORTAL_ARCHITECTURE.md) and [Framer handoff prompt](docs/FRAMER_CLIENT_PORTAL_PROMPT.md).

**Build your position.** Enterprise capability. Small-town accessibility. Independent ownership.

Current product direction: [PRODUCT_VISION.md](PRODUCT_VISION.md). Acquisition, business audits, company people/planned shifts and local CUT production share one Next.js workspace. The conversational Agent increment adds private chat and a persistent composer; paid models remain disabled until separately configured and approved. See [Windows ChatGPT plan setup](docs/CHATGPT_PLAN.md), [docs/IR_AGENT_CHAT.md](docs/IR_AGENT_CHAT.md), [docs/STUDIO.md](docs/STUDIO.md), [ROADMAP.md](ROADMAP.md) and [CHANGELOG.md](CHANGELOG.md). Payroll execution, payments and the broader workforce platform remain phased work.

A Next.js App Router acquisition CRM with Supabase authentication, organization-level RLS, businesses, leads, notes, pipeline, and Prospect Batch 001 import/research. CSV preview/mapping, deduplication, editable three-point reviews, owner approval gates and draft-only outreach preparation are implemented. Controlled preparation agents, bounded free OpenStreetMap discovery, optional Explee discovery, and a browser-local XLSX/CSV converter are implemented. Opt-in hourly discovery, agreed appointments and ten-second dashboard refresh are implemented. The local acquisition engine adds public-web research, optional Ollama/OpenAI recommendations and explicitly approved seven-day Gmail/follow-up/appointment policies. Google setup and owner approval are required; installing does not activate a campaign. Payments and unattended hosted scheduling remain unimplemented.

The installed Windows edition now supports approved in-app updates; trusted main pushes build and publish checked releases automatically. For the personal Windows application and phone setup, see `docs/PERSONAL_APP.md`. For the preparation queue, see `docs/AGENT_CONTROL.md`. Hourly targets, runner availability and opportunity-value definitions are in `docs/ACQUISITION_AUTOMATION.md`. Spreadsheet templates and their limits are documented in `docs/DATA_CONVERTER.md`; the proposed company-template product direction is in `docs/COMPANY_WORKSPACES.md`.

For regional discovery, >1,000-lead pipelines, research verification, reply permissions and the bounded automatic campaign, see [docs/ACQUISITION_ENGINE.md](docs/ACQUISITION_ENGINE.md).

Spotlight-first workflow and the seven draft templates are documented in [docs/SPOTLIGHT_SLICE_4.md](docs/SPOTLIGHT_SLICE_4.md); [verify.json](verify.json) records the slice verification.

## Requirements

For model setup, open **iR Agent → Settings → Model**. Unavailable choices show a connection walkthrough. Hosted users can download a safe desktop connection from Settings or **Studio → Studio setup walkthrough**, then import it in the updated Windows app; an old `.env.local` is unnecessary. ChatGPT uses the bundled PC connection. See [ChatGPT setup](docs/CHATGPT_PLAN.md) and [editable company memory starters](docs/AGENT_MEMORY.md). For an RTX 3070, use the [local model setup kit and reviewed-learning workflow](docs/LOCAL_AGENT.md).

One login can operate both Business and Creator workspaces. Add another workspace in Settings and use the existing switcher; permissions and data remain isolated. [ECOSYSTEM.md](ECOSYSTEM.md) distinguishes current local Studio functionality from future CUT/+ and creator-network integrations.

- Node.js 22.12+ (tested on 24), npm, Docker with Compose v2 for local services.
- Roughly 2 GB free for the lightweight Phase 1 stack and application; the full Supabase CLI stack needs considerably more.
- No paid account or external credentials needed for the lightweight local setup. GitHub access is needed only to synchronize source.

## Run locally (recommended for Phase 1)

```sh
npm ci
npm run local
```

Windows checkout: see `docs/WINDOWS_SETUP.md` for non-destructive sync/startup instructions. `localhost` refers to the computer running Next.js.

Open **http://localhost:3030**, choose Workspace → Create an account, then create your organization. Passwords require at least 12 characters. Local accounts auto-confirm; local email delivery is not configured. Add your own businesses; the app never seeds dashboard figures.

`local:env` creates ignored `.env.local` and `work/stack.env` files with randomly generated **local-only** credentials. It refuses to overwrite existing files. `local:up` runs PostgreSQL 15, Supabase Auth (GoTrue), PostgREST, and a loopback-only gateway. This profile implements the Phase 1 backend; it excludes Storage, Realtime, Studio, and email delivery. It is not a production self-hosting template. Only port 54321 (API) binds to loopback. PostgreSQL stays on Docker networking at `db:5432`; local maintenance uses `docker exec`. Containers use `restart: unless-stopped`. Data persists in the `irrelevant-phase1_phase1-db` Docker volume. `local:migrate` records the migration version and safely skips it on subsequent runs.

```sh
npm run local:down  # stop without deleting your local database
npm run local:up    # resume
```

Do not regenerate local credentials against an existing volume. Back up your data first if deliberately resetting the development stack. Do not use the lightweight profile and the full CLI stack simultaneously; they share ports.

## Standard Supabase CLI or hosted development project

The normal `supabase/config.toml` and migration are included. As an alternative to the lightweight profile:

```sh
cp .env.example .env.local
npm run db:start
# Use the URL and anon/publishable key printed by the CLI in .env.local.
npm run dev
```

The CLI applies migrations on first startup. `npm run db:reset` is destructive to the **local CLI database**; do not run it against valuable data. For a dedicated hosted development Supabase project, set its URL and publishable key in `.env.local` and apply all versioned SQL files in `supabase/migrations/` in chronological order using the Supabase SQL editor or your normal migration process. Do not use a service-role key as the publishable key. Restart Next.js after changing environment values.

For hosted Auth, configure Site URL and the exact `/auth/callback` redirect for your origin. Enable email/password auth, email confirmations, SMTP, rate limits, and abuse protection. The callback uses PKCE; follow the Supabase PKCE email confirmation template requirements. Organization membership is checked server-side for every operation. The browser never calls Supabase directly.

## Prospect Batch 001

Open **Imports**, upload a CSV or load the included `data/imports/irrelevant_os_30_prospects.csv`, map columns, review the persisted preview, then explicitly import as organization owner. Use **Research** for the A/B/C queue and editable three-point reviews. Owner approval of a sourced, verified observation is required for Ready for Outreach. **Outreach drafts** prepares neutral introductions and call scripts without sending. See `docs/PROSPECT_BATCH_001.md` for exact behavior and local import results.

`npm run batch:import` explicitly creates/reuses a dedicated local workspace with an ignored owner login file and imports all 30 records. It is local-only and idempotent. Database contents and generated credentials are not transferred through Git.

## What works

- Sign up, sign in, refresh sessions, sign out; protected dashboard and server actions.
- Create multiple organizations, switch between memberships, rename an organization as owner.
- Atomically create a business and its lead with source URL, recorded timestamp, source notes, public contact information, social links, optional opportunity estimate, and follow-up date.
- Deduplicate by canonical domain, or case-insensitive name + location when no website is known; duplicate creation cannot leave an orphan business.
- Search businesses, filter by stage or due follow-ups, paginate results, and view the vertical, collapsible 12-stage pipeline with stage search/jump and 12-card pages.
- Edit business details, change pipeline status, update estimates and follow-up dates, append lead notes.
- Owners can right-click a lead or use its … menu to move it to recoverable Trash, then restore it with history intact. Apply the new migration through Workspace → Update local database… in the Windows app, or npm run local:migrate from source.
- Organization-scoped, append-only activity logs generated by database triggers.
- Database-backed total leads, qualified-and-progressing leads, open estimated opportunity value, won count, and due follow-ups.
- Responsive interface, basic public brand homepage, installable PWA manifest/icons and online-only private workspace. No private offline cache.

Marking a lead Won records a manual CRM stage; it does not verify a signed agreement or payment. Estimates are not booked revenue, cash, or MRR. No synthetic production figures are shown. Notes show the latest 100 entries. The board uses server pagination and searches the full organization dataset, with 12 cards per stage page and no loaded-lead cutoff. Times and due dates use America/New_York.

## Checks

The conversational Agent update adds persistent private chat, live workspace context, local Ollama streaming and explicit workflow proposals. The default guide makes no model calls; no trained weights or paid fallback are bundled. Apply the new additive migration before using chat. See [Agent setup and limits](docs/IR_AGENT_CHAT.md) and the [motion audit and implementation specification](docs/MOTION_LANGUAGE.md).

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run test:rls
npm run test:imports
npm run test:business-audits
npm run test:creator
npm run test:chat
npm run test:agents
npm run test:acquisition
npm run test:engine
npm run test:lead-trash
npm run test:upgrade
npm run test:e2e
```

The RLS and browser tests create clearly named synthetic accounts/organizations in a **loopback-only**, explicitly enabled local database. Set `ALLOW_LOCAL_INTEGRATION_TESTS=true` in `.env.local` (generated by `local:env`). They refuse remote Supabase URLs. They never use production credentials. Fixtures remain in those test users' isolated organizations for inspection; use a fresh local development database for a clean environment. Playwright uses the existing local preview URL if `PLAYWRIGHT_BASE_URL` is set, otherwise starts the Next.js dev server. Install a compatible Chromium with `npx playwright install chromium` if no browser is installed. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` when using an existing system Chromium.

Regenerate database types after schema changes: `npm run db:types` for the standard CLI stack, or `npm run local:types` for the lightweight stack. Types are checked in, so normal builds do not require a running database. Never regenerate types against production without an approved read-only workflow.

## Repository map

- `src/app/` — public homepage, auth, setup, onboarding, protected dashboard, server actions.
- `src/components/` — branded shell, forms, tables, source-owned shadcn/ui primitives.
- `src/lib/` — Zod contracts, authenticated context, server-only data layer, typed Supabase client.
- `supabase/` — production-targeted SQL migration and full CLI configuration.
- `local-stack/`, `compose.phase1.yml`, `scripts/local-*.mjs` — optional local Phase 1 services.
- `tests/unit/`, `tests/integration/`, `tests/e2e/` — validation, real API/RLS integrity, browser workflows.
- `docs/` — architecture, database, security, sales workflow, Google integration plan, roadmap.

## Production path and current limits

Vercel-compatible `npm run build` / `npm run start`; no Vercel-specific runtime or Framer dependency. Use a managed Supabase project, HTTPS, reviewed environment settings, and run the migration in staging before production. Keep `.env.local` and `work/` out of Git. The application is a private operator preview, not a certified enterprise SaaS. Previous personal previews run on Render; this increment must pass the checks and receive its database migration before rollout. The source remains compatible with Vercel; no Vercel deployment is required.

Membership invitations/management, password recovery UI, MFA enforcement, data export/deletion tooling, database backup/restore drills, error monitoring, and production abuse controls remain hardening work. Members can edit CRM records in their own organization; only owners can rename it. There is no in-app membership mutation. Import and review approval require owner role; members may edit research and drafts. Administrators may provision memberships through reviewed database administration until invitations are built. Users must not be allowed to self-enroll into existing organizations.

The public site is only a truthful brand homepage in this phase. Services, partnerships, work, review intake, contact, privacy, and terms pages are planned; no unauthorized client materials, invented results, or testimonials are included. No claim about another creator's sales results is relied upon.

Next: validate this bounded personal engine with owner-reviewed evidence, then harden hosted scheduling, verified qualification scoring and commercial multi-company operations. Discovery, import and research proposals are implemented; fully autonomous contract closing is not. See `docs/ROADMAP.md` for acceptance criteria.

## Creator shared foundation (0.4.1 development)

The creator expansion adds typed Business/Creator/Agency workspaces under the same login, private creator identity/goals/milestone records and owner-only JSON export. The existing CRM and approval boundaries remain. Create a Creator workspace to begin; no public profile, marketplace or paid membership is claimed. Apply `20261129013053_creator_workspace_foundation.sql` to the intended database before using it. No new credentials are required.

Product/rollout details: [CREATOR_ECONOMY.md](CREATOR_ECONOMY.md), [NETWORK_ARCHITECTURE.md](NETWORK_ARCHITECTURE.md), [docs/CREATOR_FOUNDATION.md](docs/CREATOR_FOUNDATION.md). This is staged development, not an already deployed update.

## Current release candidate

The standalone build can be packaged as a personal Electron Windows application. The manual Windows packaging workflow produces a checksum-verified portable ZIP and tests native setup → bundled server → sign-in UI. Desktop real-database testing runs separately on the local backend. See `docs/PERSONAL_APP.md`.

Production requires `OPERATOR_EMAIL_ALLOWLIST` (exact operator emails, comma-separated). It defaults to deny in production; local development signup remains available. Runtime server aliases `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` let the desktop choose a backend without rebuilding. No privileged key is accepted by desktop setup.

`vercel.json` disables automatic Git deployments while the commercial hosting plan decision is pending. This prevents a source push from silently publishing this release. Remove that gate only when the authorized hosting plan and release configuration are ready. No database contents are synchronized through Git or desktop packaging.

## Unified Studio development

The OS now includes a native React CUT workbench (projects, editor, captions, tools and render queue), a shared charcoal/lime motion system, and the CUT 0.3.0 production engine, five-choice guided navigation and Agency/Company/Creator workflow presets. Company operations store owner-only employee records and conflict-checked planned shifts separately from CRM leads. Payroll remains provider setup and schedule export preparation. See [ECOSYSTEM.md](ECOSYSTEM.md) and [docs/STUDIO.md](docs/STUDIO.md) for actual capabilities and local runtime setup.

Apply `20261129041700_unified_studio_company.sql` with `npm run local:migrate` for the local database. Existing data is retained. Hosted databases require the same additive migration before a new web release. The desktop includes worker source, not Python/FFmpeg binaries; it can reuse the installed CUT runtime. Hosting costs are unchanged; PC-off phone access does not include video processing.

`npm run test:studio` checks local company permissions and shift concurrency. The full local media browser test requires `IR_STUDIO_TEST=true`, a configured Python environment and offline speech model; it is explicitly skipped without them. No production fixtures are created.

On a development machine with limited disk space, set `IR_DISABLE_DEV_CACHE=true` to skip the optional Turbopack disk cache. This trades warm restarts for lower temporary storage use; it does not change application data or production behavior. Motion library notices are served at `/licenses/motion.txt`.
