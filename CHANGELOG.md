# Changelog

## 0.4.0 — Independent business revenue foundation (2026-11-28)

- Adopted the enterprise-infrastructure product vision and documented a phased six-module roadmap, managed-service pricing experiments, market-validation workflow, repository assessment and security boundaries.
- Established the Command Center's real business-audit, approved-report and reported-demand counts alongside existing CRM/appointment metrics.
- Added CRM-linked five-category business audits with evidence/owner-interview citations, manual ratings, confidence, recommendations, difficulty, scoped services and explicitly assumed economic ranges.
- Added optimistic revisions, owner-only RLS/RPC writes, append-only history and manual saved-revision report approval. Edits invalidate approval. Private interview notes and unverified hypotheses stay out of the printable client report.
- Added browser Print / Save as PDF reporting. No server PDF generator, report delivery, proposal acceptance or payment execution is claimed.
- Added structured reported problems, source dates, optional reported spending/willingness, outcomes and explicit internal aggregation authorization. Demand counts distinct businesses separately from reports within the organization.
- Preserved the existing three-point outreach review and all communication approval/budget/suppression controls. No campaign, charge, paid plan, payroll service or CUT integration is activated.

Configuration: apply `20261128212036_independent_business_audits.sql` to the selected database. New features need no provider API key. Existing local/hosted accounts remain separate. The existing homepage/CRM remains usable with a missing-migration notice until the update is applied.

Current validation results and rollout limitations are recorded in `docs/ENTERPRISE_FOUNDATION.md` before release. This is a personal-preview foundation, not enterprise/public SaaS certification.

## Previous personal preview releases

Startup/motion (0.3.6), CUT-style sidebar/mobile navigation (0.3.7), prior CRM/import/acquisition improvements and platform limits are documented in `docs/PERSONAL_RELEASE_NOTES.md` and the GitHub release history.
