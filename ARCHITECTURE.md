# Architecture — current enterprise-foundation increment

The detailed implementation architecture remains in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), with schema contracts in [docs/DATABASE.md](docs/DATABASE.md) and security in [SECURITY.md](SECURITY.md).

One existing Next.js App Router application, TypeScript, Tailwind and source-owned shadcn-style components serve the public homepage and private workspace. Supabase Auth/PostgreSQL/RLS remain the data foundation. The same standalone application runs in Render and the Windows Electron shell; Vercel-compatible configuration is retained. No application or database is reinitialized. No paid infrastructure or new application dependency is introduced.

## Decisions, 2026-11-28

1. **Extend the revenue workflow first.** The Command Center adds actual business-audit/report and reported-demand metrics. It does not display fake MRR, invoices, contracts or payroll figures for unimplemented systems.
2. **Separate business audits from outreach reviews.** The existing three-pillar Growth Review still gates outreach. A five-category business-audit approval only authorizes report export; it never changes pipeline status, sends mail or enables a campaign.
3. **Owner-only sensitive research.** New audit, pain-point and history rows carry organization IDs and composite tenant foreign keys. The current operator owner may manage them; ordinary members cannot read financial/interview details. Future customer sharing requires a separate role/lifecycle design.
4. **Typed research documents with revision history.** Five fixed categories hold a primary finding, evidence, rating, recommendation, difficulty, service and optional bounded monthly estimate. PostgreSQL and Zod validate documents. Optimistic revisions reject stale edits. Every successful mutation appends an actor-attributed history entry; editing clears approval.
5. **Snapshot external artifacts.** Approval captures business identity and the saved document revision. Private interview notes are removed. The printable client report renders verified findings; other categories remain explicitly unassessed. Browser Print / Save as PDF is the implemented export, not a server PDF or email-delivery service.
6. **Show evidence coverage, not invented precision.** A 0–100 operator rubric appears only when all five categories have verified evidence and ratings. Partial coverage remains unscored. Estimates require low/high amounts and assumptions; overlapping revenue/savings estimates are not summed.
7. **Aggregate with authorization inside the organization.** Demand groups use manually selected problem themes and count distinct CRM businesses separately from reports. Only explicitly authorized records enter these counts. There is no platform-wide or cross-tenant analytics endpoint.
8. **Keep financial proposals distinct from transactions.** Proposed one-time/monthly service fees are editable research data. They do not configure billing, execute payments or establish signed contracts.
9. **Keep future module boundaries real.** CUT is now integrated through native OS controls and an owner-authenticated, tenant-scoped local worker; media remains on the PC and project labels sync through RLS. Preserve these boundaries when extending production features. Workforce needs appropriately scoped permissions and retention before storing operational employee records. Module enablement must become a server capability, not a renamed sidebar label.

Read path: verified session → organization membership/owner → caller-JWT Supabase client → RLS-protected rows. Write path: Zod server action → security-invoker public RPC wrapper → private, fixed-search-path capability that rechecks the caller and owner → transactional writes/history. No service-role application client is used.


## Creator shared-foundation decisions (0.4.1)

The same identity may own/join multiple isolated Business, Creator and Agency workspaces. `workspace_experiences` adds a presentation context without changing membership/auth claims. Legacy workspaces default to Business. The existing CRM, audit, Google and cost/approval boundaries are reused; no separate creator authentication/CRM service is created.

Creator profiles/history are owner-only, private/self-reported documents with Zod/database validation and optimistic revisions. New write capabilities use public invoker wrappers/private owner-checked functions, organization-first locks and append-only private history. JSON export is scoped by validated active membership, not request IDs or paid tier. It remains available after switching experiences. No anonymous/public SELECT, media store, payment account or cross-tenant match is enabled.

The four intended experiences and future participant sharing/moderation contracts are specified in [NETWORK_ARCHITECTURE.md](NETWORK_ARCHITECTURE.md). Complete field/rollout/test boundaries are in [docs/CREATOR_FOUNDATION.md](docs/CREATOR_FOUNDATION.md). Existing owner/member permissions and production operator allowlist remain; full account lifecycle is not replaced by an experience selector.
