# iRRELEVANT ecosystem — stable core, validated modules

## Current priority and status

Complete and validate OS as iRRELEVANT CO.'s acquisition and delivery system before expanding unfinished products. Useful infrastructure for independent businesses and creators, real paid work and manageable delivery are the goal. Prices, revenue goals and future membership tiers remain hypotheses.

OS already contains a native Studio interface over the recovered CUT worker: projects, source upload, clip/caption editing, approved render selection, tools and exports. This is a bounded local production integration, not a finished cloud production platform or a migration of every standalone CUT library. Preserve working code and independent libraries. Do not rebuild or merge additional unfinished products simply to share branding.

The creator/network directive informs this architecture. Marketplace, public profiles, matching, community, memberships, payouts and recognition are future modules, not release claims. iRRELEVANT + has no live membership, entitlement or billing implementation.

## One identity, multiple capacities

Supabase Auth supplies one identity. Organization membership grants owner/member access to isolated workspaces. One login can create and switch between Business, Creator and Agency workspaces today, including operating as both a business and a creator. Settings → Add a Business or Creator workspace reuses transactional organization creation. Switching is a preference; each server request revalidates membership.

Workspace experience and the Agency/Company/Creator navigation preset are presentation settings, not permission roles or paid entitlements. Changing them does not grant platform administration, convert leads into employees, share data across organizations or change billing. Creator profile editing currently requires the Creator experience; existing private profiles remain exportable after changing experience. Use separate workspaces for simultaneous independent business/creator records rather than duplicating accounts. A future combined view must compose authorized modules without weakening these rules.

## Shared core that modules must reuse

| Responsibility | Integration rule |
| --- | --- |
| Identity and tenancy | Existing Auth, validated membership, RLS and tenant references; no second user database or application service-role bypass |
| CRM and evidence | Stable business/lead IDs, provenance, verification, revision and suppression; no copying private contacts into a public directory |
| Projects and deliverables | Stable organization/project references and explicit participant grants; never expose a whole tenant to a collaborator |
| Approvals | Versioned, actor-attributed approval of the actual artifact; memory or an entitlement never authorizes sending or publication |
| Integrations | Server-only adapters, least-privilege OAuth, encrypted credentials, disconnect and unknown-outcome handling |
| Jobs | Typed/versioned commands, idempotency, bounded costs, safe retries, cancellation, ownership and observable outcomes |
| Finance | Future shared contract/invoice/payment ledger; expected value, signed agreement and verified cash remain distinct |
| Lifecycle | Authorized exports, retention, deletion, backup/restore and device-loss procedures before wider rollout |

Module UI composes inside the existing Next.js shell. Domain contracts and server-side adapters isolate runtime/provider changes. Availability comes from server-authorized capabilities, with visible setup explanations. Navigation and disabled buttons are never security controls.

## CUT contract

**Implemented:** native Studio uses `/api/studio/engine/*`; every request checks authenticated owner and loopback PC runtime. Node pairs with a private ephemeral worker using an in-memory secret. The library is scoped by backend URL plus organization. `studio_projects` syncs project names/client labels through RLS. Media, captions, models, source paths and exports remain local. The phone can view synced names with the PC off; it cannot queue PC rendering or play local media. Standalone libraries are retained, not silently imported.

**Future:** introduce asset metadata and typed production jobs with schema version, organization/project ID, operation, approved inputs, rights evidence, budget, idempotency key and actor. A paired worker must authenticate a device-scoped capability, recheck tenant/asset authorization, report stages and acknowledge cancellation. No arbitrary shell, path or network target from chat or jobs. Keep loopback private; no public PC port forwarding.

Cloud media, signed uploads, remote review and device-off rendering need separate storage/RLS, retention, rights, cost and worker designs. Validate synthetic and authorized pilot projects end to end before enabling another processing adapter. Completed renders do not imply publication permission.

## iRRELEVANT + and network contract

Future memberships use server-authorized entitlements over the same identity/workspace core, not another login or hardcoded UI tier. Preserve free authorized export. Payment adapters consume verified, idempotent webhooks; a Checkout redirect never proves payment. Recurring subscriptions do not replace signed annual service agreements. No live charges, payouts, escrow or billing activation are included here.

Opportunities belong to the posting workspace; applications and creator work belong to the applicant workspace. Explicit, revocable participant grants expose only selected approved briefs, portfolio fields or deliverables, not general cross-tenant reads. Public profiles need an opt-in projection, per-field visibility, rights consent, moderation, blocking/reporting and retention controls. Private rates, goals, account email, precise location, client budgets, interviews and payroll fields are excluded by default.

Matching must explain evidence, availability, scope and budget assumptions. Follower counts do not substitute for skills, reliability or verified outcomes. No automatic awards. Recognition remains non-monetary and non-transferable; investments, cash redemption and regulated finance are outside this plan.

## Delivery gates

1. Validate current sign-in, model setup, tenant isolation, imports, research, approvals and Studio on supported PCs. Keep separate API billing off by default.
2. Prove approved outreach → agreed meeting → signed scope → verified payment → tracked delivery/costs. Build missing contracts/payment/client access deliberately.
3. Add rights-aware asset/job contracts and tested participant sharing. Extend CUT through adapters while preserving current media and accounts.
4. Pilot creator collaboration and measurable outcomes with private, authorized records. Add public/network surfaces only after privacy and moderation gates.
5. Validate membership demand and costs before activating + entitlements or payments. Keep infrastructure bounded and subject to approval.

See [Studio](docs/STUDIO.md), [Creator foundation](docs/CREATOR_FOUNDATION.md), [network architecture](NETWORK_ARCHITECTURE.md), [security](SECURITY.md) and [roadmap](ROADMAP.md).


## Company admission and creative references

See [COMPANY_ONBOARDING.md](docs/COMPANY_ONBOARDING.md) for saved company blueprints, separate production/staffing/service records, optional approved-site admission and assigned operator entry. Navigation labels and workspace kinds remain separate from permission roles. The Studio reference library imports private creative documents and applies supported new-clip aspect ratios; missing Ronin source, automatic reference-matched edits and embedded Muse accounts remain unimplemented. CUT rendering continues on the PC, with no additional hosting tier.
