# Product roadmap and prioritized implementation backlog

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

Integrate CUT through defined local/remote worker, storage, identity and budget contracts. Existing separate creative functionality must remain usable. FCPXML, hosted rendering and social publishing are not implemented by the audit increment.

## Phase 4 — Opt-in regional network

Directory, referrals, service requests and employment opportunities require active participating businesses, explicit sharing consent and field-level public visibility. Do not expose CRM/interview data as a directory by default.

## Phase 5 — Repeatable geographic expansion

Package validated region/industry configurations, supported migrations, service economics and eventually self-service onboarding. No separate app per town. Commercial pricing and infrastructure commitments remain decisions supported by pilot evidence.
