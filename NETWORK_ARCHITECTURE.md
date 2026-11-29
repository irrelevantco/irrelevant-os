# Shared identity, workspaces and future network

The existing Next.js application, Supabase identity and caller-JWT database client remain shared. A person can own or join multiple isolated workspaces using one login. Different workspace experiences do not create disconnected authentication, CRM, storage or messaging systems.

## Current capability boundaries

| Context | Implemented experience | Authority |
| --- | --- | --- |
| Business | Existing CRM, research, audits, controlled acquisition | Existing owner/member permissions; sensitive audits owner-only |
| Creator | Shared CRM plus private professional profile, goals, milestone and export | Current workspace owners only for creator data |
| Agency | Existing acquisition/business workflow, with Agency identity label | Existing owner/member permissions; no cross-client data access implied |
| Platform administrator | Planned administrative capability | No selectable experience or new administrator role; provisioning/security design required |

`workspace_experiences` stores organization-scoped kind/revision. Missing metadata defaults to Business; a missing migration keeps the existing business shell usable and presents an update notice in settings. Members can read their own workspace kind; only owners can change it through a validated RPC. Type changes preserve existing records, permissions, integration credentials, campaign policy and billing configuration. They neither start new automation nor grant new organizational membership.

`creator_profiles` stores one private document per organization with revision and update timestamp. `creator_profile_history` records successful versions, authenticated actor and time. Owners may read; members, outsiders and anonymous clients may not. Direct DML is revoked. Narrow private write capabilities use fixed search paths, explicit owner checks, organization row locks, expected revisions and database validation. Public wrappers use invoker rights. General activity logs contain changed field names, not profile bodies or financial goals.

Creator editing requires a Creator workspace. Owner export and retained-data access continue after switching experiences. Export derives organization from the validated session context, accepts no authority from query parameters, uses private/no-store responses and requires no paid entitlement. Existing HTTP-only session/cookie validation and the private production operator allowlist remain. An experience is not a replacement for manager/employee/collaborator invitations or a full account lifecycle.

## Future sharing and module contracts

Before public profiles/network access, add an explicit public projection, publish/unpublish approval, per-field contact/region/rate visibility, rights consent, storage access policies, moderation/report/block controls, abuse limits and lifecycle/retention procedures. Private income goals, interview notes, account email, precise locations and client budgets must never enter a public projection by default. RLS must protect database access independently of navigation.

A future opportunity belongs to its posting workspace. An application belongs to its applicant workspace and references the opportunity through an intentionally scoped participant permission. Approved invitations/share grants may reveal only selected briefs/portfolio fields; there is no general cross-tenant SELECT. Platform moderation needs separately provisioned, auditable least-privilege capabilities.

Reuse existing CRM source provenance, public-source fetch restrictions, Google encrypted-token boundaries, suppression and exact-message/policy approvals. Reuse proposals/payment/delivery systems when implemented rather than duplicating them. CUT needs a separate tenant-owned asset/job/storage/budget contract; no directory link is treated as integration.

Migration and rollout: [docs/CREATOR_FOUNDATION.md](docs/CREATOR_FOUNDATION.md). Detailed prior architecture: [ARCHITECTURE.md](ARCHITECTURE.md).
