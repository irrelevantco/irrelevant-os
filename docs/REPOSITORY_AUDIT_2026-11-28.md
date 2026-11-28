# Repository audit against the enterprise-infrastructure direction

Inspection covered the tracked source/dependency/deployment/migration/test inventory and the principal authentication, organization, CRM, research, integration, automation, desktop and responsive-shell boundaries. This is a development assessment, not an exhaustive security audit or a verification of customer results.

| Area | Existing/reusable implementation | Gap or next acceptance boundary |
| --- | --- | --- |
| Runtime/deployment | Next App Router/TS/React, Tailwind/source-owned components, Supabase, Render free standalone, Vercel config, Electron/Windows checked update feed | Free hosted sleep, no unattended worker; native publisher signing and managed observability remain |
| Identity/tenancy | `requireContext`, Auth `getUser`, organization membership, RLS/composite keys, caller-JWT server clients | Owner/member only; allowlisted private preview, invitations/recovery/MFA/client role lifecycle unfinished |
| CRM/acquisition | Businesses/leads/notes, source metadata, soft removal/restore, full-count metrics, responsive pipeline, CSV preview/dedup/idempotency | No signed-contract/payment ledger; imported leads do not establish client success |
| Research | Three-point reviews, manual verification, captured public sources, optional bounded AI adapters | Five-category administrative/business audit was missing; added in this increment |
| Communications | Google OAuth/encrypted-token boundaries, exact drafts/policy approval, suppression and quotas, appointments/replies | Live connection depends on each app workspace; ChatGPT connections do not configure it. No campaign is enabled by this work |
| Market validation | Free-form CRM notes | Structured reported problems/authorization/aggregates were missing; added in this increment |
| Operations/workforce | Appointments and browser-local spreadsheet templates | Operational task/employee/applicant/payroll/ADP/Kronos data stores/connectors not implemented |
| Creative | Separate CUT program and recovered local worker exist outside this repository | No CUT SSO/shared asset storage/render contract; preserve it rather than pretend a sidebar link is integration |
| Public site/legal | Branded home and PWA assets; privacy-conscious online-only worker | Full services/intake/privacy/terms pages and abuse controls remain |
| Economics | Opportunity estimates, proposed offers and example packages | Actual costs, labor, signed revenue, cash, MRR and margin need a real commercial ledger |

## Implemented next increment

Independent Business Audit Engine, structured CRM-linked demand feedback, immutable revisions/manual approval, printable approved reports and Command Center metrics. Reuses existing forms, cards, owner context, RLS helpers, Postgres RPC conventions, CRM links, print/browser capabilities and CUT-style mobile navigation. No new runtime service or package is needed.

## Technical debt and limits

Older roadmap/session paragraphs describe historical milestones and sometimes say later-delivered Gmail/discovery/import work is unimplemented. Current status belongs in the root product roadmap and this inventory; historical sections are retained for traceability. The initial public website/production rollout claims need to remain bounded.

Existing private owner/member data models do not yet support safely selling configurable company workspaces. Browser-local payroll/employee/resume templates are conversion tools, not native HR/payroll implementations. There are no verified proposal/contract/payment/cost-ledger modules. No static cards should be added for these missing metrics.

The existing deployment/secret/budget/send boundaries and lead-removal flow must continue passing regression tests. New sensitive tables deliberately remain owner-only until customer sharing and appropriate retention can be implemented. The new JSON document format requires explicit migrations/version handling if its schema evolves; revision numbers track content changes, not arbitrary future schema compatibility.

## Required verification

Type checks, lint, unit validation/scoring tests, local Data API/RLS and revision/idempotency tests, actual desktop/mobile browser creation/approval/print/feedback flows, existing CRM regression suite and production build. Never create fixture companies, interviews or paid outcomes in a live customer database. Migrations are additive and no paid hosting or provider purchase is needed.
