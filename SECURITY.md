# Security and access boundaries

Detailed existing controls and known notices are in [docs/SECURITY.md](docs/SECURITY.md). This increment extends the private operator workflow; it is not a declaration of enterprise or public self-service readiness.

## Business audits and market feedback

- Supabase Auth `getUser()` and organization membership are verified server-side. The current preference cookie is not authority; user-editable metadata is not an authorization source.
- Audit, pain-point and history tables carry organization IDs, RLS and composite tenant foreign keys. Only current organization owners may read these sensitive interview/financial records. Ordinary members, outsiders and anonymous clients cannot read them.
- The application uses the caller's JWT with a publishable key. Direct insert/update/delete grants on the new tables are denied. A public security-invoker wrapper reaches a private fixed-search-path write capability which rechecks `auth.uid()`, owner status, active lead, linked audit and expected revision.
- Zod and PostgreSQL both validate evidence, field/amount bounds and assumptions. A human verification flag is an attestation, not proof that the application independently checked a claim.
- Successful creates/edits/approvals append actor-attributed revision history. Clients cannot rewrite history. Existing general activity logs record changed field names, not interview or financial document bodies.
- Approval requires an explicit saved-revision review and at least one verified sourced finding. Report snapshots omit private interview notes; the printable client report excludes unverified hypotheses. Editing removes approval, and an outdated report URL cannot render the previous report.
- Report approval does not authorize external delivery, email, payment or pipeline readiness. Existing three-point/outreach/suppression/sender/quota/policy controls remain separate.
- Internal demand groups include only business-authorized records in the current organization. They are not cross-tenant or public data. Company employee/applicant work records are separate owner-private modules; protected-characteristic assessments and automated employment/payroll decisions are not implemented.

## Remaining launch work

The current account model is owner/member with a private production operator allowlist. Platform-admin/operator/business-owner/manager/employee/collaborator lifecycle, invitations, recovery/MFA UI and appropriate client sharing are not complete. Do not remove the allowlist and represent this as a production-ready customer SaaS.

Establish retention/erasure procedures, ownership transfer, full exports, backup/restore drills, production monitoring, legal/privacy terms and permission review before onboarding broader client data. Source review and automated tests do not constitute a penetration test or certification. Existing hosted advisor notices for preserved legacy tables and guarded older RPCs remain documented; this release does not claim a clean advisor report.

Never buy paid infrastructure, activate a live campaign, execute a live payment or change security/account permissions as a side effect of installation. New operational providers must have least-privilege authorization, encrypted secrets, bounded spending and separately approved sensitive actions.


## Creator foundation

Business/Creator/Agency workspace kind never grants platform administration or changes owner/member permissions. Typed creation reuses the authenticated organization transaction; invalid kinds cannot leave orphan memberships. Creator profiles/history are owner-only, with no public projection. Private goals/rates/credits do not enter member activity bodies, which contain only changed field names. Owner-only JSON export uses the validated current workspace, no arbitrary query ID, private/no-store headers and no subscription gate. Type changes preserve data/export while disabling editing outside Creator.

New write capabilities recheck ownership, serialize with organization locks, validate bounded documents and reject stale revisions. Direct client DML/history deletion is denied. Public profile publication, contributor rights/moderation, blocking/reporting, finer roles and participant sharing remain required before network launch. See [NETWORK_ARCHITECTURE.md](NETWORK_ARCHITECTURE.md) and [docs/CREATOR_FOUNDATION.md](docs/CREATOR_FOUNDATION.md).


## Verified company admission

Optional company admission adds a database-assigned operator registry and domain/account approvals, confirmed-email DNS/meta proof and short-lived server-signed attestations. The membership helpers, including optimized CRM reads, check active site admission when enabled. Operators still require explicit organization support memberships. No website or onboarding setting can grant operator status. Admission secrets and events are in unexposed private tables with RLS and no client table grants. Defaults preserve the private preview; enabling customer registration requires the matching server/database configuration. See [company onboarding](docs/COMPANY_ONBOARDING.md).
