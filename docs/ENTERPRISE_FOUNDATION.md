# Independent business foundation — 0.4.0

This increment implements the immediate commercial foundation from [the supplied directive](PRODUCT_DIRECTIVE_2026-11-28.md). It does not implement the entire six-module platform. Current product scope, architecture, experimental pricing and subsequent work are in the root product documents.

## Use the workflow

1. Open **Overview**, now headed **Command center**. Existing pipeline/inventory/opportunity totals still use real CRM data. The new business-insight card counts active-lead audits, approved reports, reported problems and businesses authorized for internal demand counts.
2. Open a CRM lead and choose **Business audit**. Creating it is idempotent: one editable five-category audit per lead. The existing three-point Growth Review remains available separately.
3. Assess Revenue, Expenses, Workforce, Operations, and Ownership and Infrastructure. Record observations, recommendations, public URLs or owner-interview citations, verification, confidence, research dates, operator health ratings, priority, implementation difficulty, recommended services and optional economic estimates. Keep confidential interview material in **Private owner-interview notes**. Evidence citations appear in the client report.
4. Unknown money/rating fields remain blank. Economic ranges require a type, ordered bounds and calculation assumptions. Each health rating is an operator assessment from 0 (urgent) to 4 (healthy); the overall score is withheld until all five categories have verified findings and ratings. It is a research rubric, not a validated financial or workforce assessment.
5. Save, review the saved revision and explicitly approve **client report export**. A summary and at least one verified source-backed or interview-backed finding are required. Open the approved report and use **Print / Save as PDF**. Choose your browser's Save as PDF destination. Reports show incomplete coverage, evidence, estimates/assumptions, the prioritized roadmap and proposed pricing. Unverified/rejected observations and private interview notes are excluded from rendered client content.
6. Editing an audit increments its revision and clears report approval/export access. Approval does not send the report, set Ready for Outreach, approve email, change billing or verify a client budget. An already downloaded PDF cannot be revoked; share the reviewed current report deliberately.
7. From the lead or audit, choose **Record a business-reported problem**. Record the business's actual account, industry-linked region, size, frequency, solution, reported spending/willingness, optional impact assumptions, requested features, sales and implementation outcomes. This is manual interview/interaction intake; hypotheses cannot be submitted as reported demand without a false attestation.
8. Aggregation permission is separate and off by default. Only authorized records contribute to **Market demand**, within the current organization. The summary shows up to 30 recurring theme/category/industry/region groups; individual records are paginated 25 per page. Business counts deduplicate repeated reports within a group. Report counts are shown separately. Region and industry are recorded labels, not inferred standardized geography. Counts describe the recorded authorized sample, not the whole regional market.

Proposed service fees are freely editable. Essentials $299/month, Growth $599/month, Operations $999+/month and custom implementations $3,000–$10,000+ are experimental managed-service ideas documented for validation; this release does not create Stripe plans or subscriptions.

## Data and permissions

Migration: `supabase/migrations/20261128212036_independent_business_audits.sql`.

- `business_audits`: organization/lead-owned JSON research, content revision and approval snapshot.
- `business_pain_points`: organization/lead-owned structured reported problems, optional same-lead audit link, CRM industry at creation and content revision.
- `business_insight_history`: append-only owner-visible versions/actions with actor and timestamp. Audit approval snapshots exclude the private interview-notes field. Private history retains the internal source document for corrections and accountability.
- `business_audit_command(org,payload)`: authenticated, owner-checked write capability with strict document validation, active-lead checks, same-tenant composite foreign keys, row locks and expected-revision conflict rejection.
- `business_insight_summary(org)`: owner-only aggregates under caller RLS, excluding trashed leads and unauthorized demand records.

All three tables enable RLS and allow owner SELECT only. Authenticated callers cannot insert/update/delete these rows directly; members and anonymous callers cannot read them. The public command wrapper is a security-invoker RPC over a narrow private definer function with a fixed search path and explicit caller/owner checks. It accepts no arbitrary table/organization role changes. Existing activity logging records changed field names, not interview/financial field values. Read pagination and foreign-key access paths are indexed.

The two-role owner/member model remains. This does not create platform-administrator, operator, manager, employee, collaborator or external client sharing roles. Full workforce/employee records, payroll, payments, client portals, data-erasure policy, backup drills and broader onboarding remain subsequent work.

## Configuration and rollout

No new API key, AI provider, paid plan or external credential is required. Keep the existing Supabase connection and authentication settings. The new forms use Zod, authenticated server actions and database validation; no service-role credential is used in the request path.

For the local repository with its existing Docker stack running:

```sh
npm ci
npm run local:migrate
npm run dev -- --hostname 127.0.0.1 --port 3030
```

Do not reset an existing database. On the Windows application, install the new app version, keep Docker running and choose **Workspace → Update local database…**, then reload. The installed updater checks the supported local stack, applies missing migrations transactionally, preserves existing counts and skips previously applied migrations. Hosted Supabase needs the same reviewed additive migration applied separately before the new routes are usable; application packaging does not migrate or copy a local database to the cloud.

Existing Gmail/Calendar authorization, suppression, sending/campaign approvals, provider allowances and local/hosted account separation continue to apply. Free Render hosting can sleep and is not an always-on automation worker.

## Verification

Tests use synthetic accounts/businesses only in explicitly permitted loopback databases. They refuse hosted fixture targets.

```sh
npm run typecheck
npm run lint
npm test
npm run test:business-audits
npm run test:upgrade
npm run build
npm run test:e2e
```

New unit checks cover complete/partial health scoring, required evidence, safe URLs/dates, financial assumptions, cents parsing, private report data and reported-problem permission. The local Data API integration suite exercises owner/member/other-tenant/anonymous behavior, direct-write denial, creation idempotency, validation, revision conflicts, manual approval, invalidation, history and authorized demand counts. The old-schema updater test applies every migration to a temporary database and compares existing CRM content byte-for-byte. Desktop/mobile browser checks create a lead, save/approve a five-category audit, generate a real PDF, verify excluded content, record/correct authorized demand and invalidate export after editing. The broader CRM/import/navigation suite remains required.

Final observed check results are recorded in the implementation report and repository CI. Passing tests is not a penetration test, independent source verification, native iPhone certification or completion of all enterprise requirements.

## Next commercial slice

Build a scoped proposal from approved audit recommendations, record the signed agreement, then test-mode provider invoices/Checkout with verified payment webhooks. Add client tasks and actual time/cost tracking before presenting recurring service profitability or a client-facing owner dashboard. Demand records should inform this backlog through real interviews and paid pilots rather than invented results.
