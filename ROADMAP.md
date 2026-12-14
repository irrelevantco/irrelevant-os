# Product roadmap and prioritized implementation backlog

## Locked slice sequence — December 13, 2026

This sequence supersedes earlier slice-numbered pitch/offer notes. The older Phase numbers below describe a historical product backlog, not current slice numbering. See [verified repository reconciliation](docs/REPO_RECONCILIATION.md) before changing schema, routes or worker contracts.

1. **Slices 1–3:** verified Gmail runtime/sender, exact-payload single-message approval/logging, daily Playbook and call follow-ups.
2. **Slice 4:** four workflow branches, editable organization Memory & Directives and the native structured guide. Automatic mode prepares templates only; per-card approval and legacy-campaign disablement remain mandatory.
3. **Pre-Slice-5 bridge:** reconcile real tables/IDs/stages and tests. Both Gmail log IDs already exist; no duplicate CRM or unnecessary ID migration.
4. **Slice 5 — RTX 3060 8GB Ollama + Model Connections + outbound paired PC worker.** The latest hardware request supersedes the older RTX 3070 label. Use 4096 context by default, explicit optional headless 8192, serialize/unload the two local profiles, and keep Ollama/native as the $0 default. Provider sign-in/BYOK is opt-in, encrypted and owner-scoped. Worker tasks must be versioned, bounded, revocable and outbound HTTPS only; never router ports, SSH tunnels, arbitrary shell or automatic Gmail sending.
5. **Slice 5.1 addendum — sign-in links across devices.** App Google/email magic-link login is distinct from Gmail/provider consent. Provider connect links are hashed, tenant/user/provider-bound, single-use, ten-minute links with explicit approval and audit/rate limits. Pairing secrets go to the PC only; active sessions and outstanding links can be revoked. Complete after the in-flight worker/Ollama core, without silently enabling paid usage.
6. **Master Visual Overhaul**, after Slice 5/5.1 and before Slice 6: improve the established paths while preserving data contracts, 16px body text, 48px targets, focus, reduced motion and transform/opacity-only motion.
7. **Slice 6 — Reply-to-Booked (official).** Reuse existing message/thread logs, tracked-reply tables and actual agreed-time scheduling. Gmail read access requires explicit consent; every outbound reply remains individually approved. Use the real `Meeting Scheduled` stage; `Booked` is not currently a pipeline enum value. Do not restore legacy automatic drips or infer an agreement from a model's suggestion.
8. **Slice 7 — Spotlight delivery/conversion: FUTURE / OUT OF SCOPE.** No pre-production before prospect agreement.
9. **Slice 8 — itemized quote builder: FUTURE / OUT OF SCOPE.** Older Slice 6 pitch/offer proposals do not authorize this build now.

No paid hosting or API spend is introduced by the bridge. Cloud model billing remains off unless the operator explicitly connects an account/key and enables its use. Pricing, revenue and performance targets are not guarantees.

Current objective: prove a manageable, revenue-generating service workflow for independent businesses. The complete six-module platform is not the current release. Earlier milestones are retained in [docs/ROADMAP.md](docs/ROADMAP.md); current product direction is [PRODUCT_VISION.md](PRODUCT_VISION.md).

## Phase 1 — Revenue infrastructure

| Priority | Work | Status / acceptance |
| --- | --- | --- |
| P0 | Repository/security/deployment audit | Inventory and limits documented; not a comprehensive penetration test |
| P0 | Auth, organizations, CRM, provenance, imports, pipeline | Existing implemented foundation; preserve regression tests |
| P0 | Command Center business-audit/demand summary | Implemented database-backed counts, with explicit missing-migration state |
| P0 | Independent Business Audit Engine | Implemented five primary findings, evidence/interview citations, ratings, estimates/assumptions, manual revisions/approval and printable report |
| P0 | CRM-linked pain-point database | Implemented structured interactions, corrections, reported budgets/outcomes and authorized internal aggregation |
| P0 | Approved outreach and follow-ups | Existing sender, suppression, quota, exact-message/policy and pause boundaries preserved; connection-specific setup remains required |
| P1 | Validate a supported pilot | Record authorized owner interviews, actual delivery hours/costs and signed/paid outcomes; do not infer demand from imported leads |
| P1 | Proposals and contracts | Next commercial build: scoped line items/deliverables/revisions, acceptance, separate signed agreement, immutable accepted revisions |
| P1 | Test-mode payment ledger | Verified/idempotent webhooks, expected payments separate from cash, no redirect-as-payment or live charging without approval |
| P1 | Client onboarding/task baseline | Signed scope → isolated client access → owned tasks/assets and delivery reporting; account lifecycle first |

## Phase 2 — Client infrastructure

- Implement invitations, recovery, MFA options/policies, ownership transfer and explicit operator/owner/manager/employee/collaborator capabilities. The current owner/member pair and private operator allowlist are not this complete lifecycle.
- Introduce a simple business-owner dashboard over real inquiries, appointments and tasks; add revenue/expense data only when connected and reconciled.
- Enforce optional modules and tenant branding through server-authorized entitlements. Preserve access to exports without artificial lock-in.
- Add full workspace export, retention, backup/restore drills, integration health and production monitoring. Validate isolation and recovery end to end.
- Finish mobile accessibility and add tested light appearance support. The current CUT-style dark shell/PWA remains the implemented UI.

## Phase 3 — Operational automation

Prioritize from authorized demand records: operational tasks/reminders, subscription/expense inventories, recruitment workflows, candidate communication, employee onboarding and shift scheduling. Integrate regulated payroll providers; do not create a native payroll processor. No protected-characteristic inference or automated hiring decisions.

Expand the guided assistant only with scoped data access, auditable proposals and separately authorized actions. Current rules/local/optional-provider boundaries remain. Reliable unattended workers need an explicit hosting/cost decision; free sleeping Render is not an always-on worker.

CUT is integrated through native OS editing controls and a tenant-scoped local worker. Preserve the existing standalone library while extending asset migration, phone-triggered PC work and delivery contracts. FCPXML, hosted rendering and social publishing remain future work.

## Phase 4 — Opt-in regional network

Directory, referrals, service requests and employment opportunities require active participating businesses, explicit sharing consent and field-level public visibility. Do not expose CRM/interview data as a directory by default.

## Phase 5 — Repeatable geographic expansion

Package validated region/industry configurations, supported migrations, service economics and eventually self-service onboarding. No separate app per town. Commercial pricing and infrastructure commitments remain decisions supported by pilot evidence.


## Creator and network expansion — parallel staged dependencies

The immediate business revenue priorities above remain in order. Do not delay proposals, signed agreements, verified payments and supported delivery to build an engagement network. The creator directive expands the mission rather than claiming the entire marketplace is complete.

| Stage | Current status / next acceptance |
| --- | --- |
| A — Shared foundations | Implemented shared login/organization switching; Business/Creator/Agency experiences; owner/member authority preserved; private creator draft, goals/milestone/history/export as pilot preparation. Full account-role lifecycle still pending |
| B — Creator MVP | Next after core commercial/account work: authorized portfolio records/media, public projection/privacy/publish review, moderated opportunities and manual applications, creator-specific CRM stages and public-source brand tools. Current CRM reuse is not the complete creator pipeline |
| C — Economic connection | Approved audit → privately reviewed brief/real budget → explicitly shared shortlist/application/invitation → signed scope/deliverable tracking; explainable matching and participant RLS required |
| D — Production and revenue | CUT worker/storage/rights contract, shared project delivery, verified payment providers, actual creator/agency cost/revenue reporting and configurable server entitlements |
| E — Community and scale | Opt-in coarse discovery, member networking, moderated Vault/contributions/events/mentorship, blocking/reporting, non-monetary recognition and authorized supply/demand learning |

Creator pricing experiments and the proposed $iRRE recognition layer are documented in [MEMBERSHIP_MODEL.md](MEMBERSHIP_MODEL.md), not activated. See [MARKETPLACE_SPEC.md](MARKETPLACE_SPEC.md), [MATCHING_ENGINE.md](MATCHING_ENGINE.md), [COMMUNITY_GUIDELINES.md](COMMUNITY_GUIDELINES.md), [CREATOR_ONBOARDING.md](CREATOR_ONBOARDING.md) and [PILOT_PROGRAM.md](PILOT_PROGRAM.md). No public creator data, financial assets, automated contract awards or self-service administrator role is introduced.

## Slice 5 / 5.1 implementation

Model profiles, Model Connections, outbound paired tasks and cross-device link/session flows are implemented in 0.8.3. See [setup and actual validation boundaries](docs/MODEL_CONNECTIONS_SLICE_5.md). External Auth configuration and physical PC validation remain acceptance work. Next remains Master Visual Overhaul, then Slice 6 **Reply-to-Booked**; Slices 7–8 remain future.
