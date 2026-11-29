# Creator shared foundation — 0.4.1 development increment

This implements Stage A plus private founder-pilot preparation from the [creator expansion directive](CREATOR_DIRECTIVE_2026-11-28.md). It extends the existing 0.4.0 business-audit foundation without replacing the business-first roadmap. Full Creator MVP, marketplace, public network, billing and CUT integration remain later work.

## What works

Use the existing login and workspace switcher. On organization creation choose Business, Creator or Agency. Creator creation is transactional and opens the private Creator profile. Existing organizations default to Business without a backfill or data rewrite. Settings lets an owner change experience after acknowledging data/permission preservation. Agency currently labels the existing business workflow; it does not provide multi-client administration.

A Creator workspace owner can save professional identity, general region, skills/services, self-reported experience, projects, aspirations, collaborator/brand interests, availability, work mode, booking preferences, proposed rates and up to ten authorized portfolio/social references. No remote content is fetched. The draft also stores an optional personal monthly income goal, weekly capacity, challenge, next milestone, target date, manual progress status and weekly progress notes. This is manual goal tracking, not a generated multi-step development roadmap.

Profiles are private and self-reported. There are no public URLs, image uploads, detailed project/credit verification records, earnings claims, follower rankings, membership charges or marketplace listings. Founder name/content is not seeded into real workspaces. Test fixtures explicitly identify N A R Y as synthetic and use example.test URLs; real founder materials require owner input/authorization.

Every save checks an expected revision, stores a private history entry and rejects stale/concurrent overwrites. General activity logs record only changed field names. The existing CRM, three-point outreach approval, five-category business audit, Gmail/Calendar boundaries and campaign settings remain separate and unchanged.

**Export creator profile (JSON)** downloads schema-versioned professional information and goals for the active workspace, with no paid entitlement check. The response is private/no-store and accepts no workspace authority from query parameters. Switching away from Creator disables editing but preserves private data/export; Settings retains a link when a profile exists. A complete asset/portfolio binary export is future work because no media store/upload is implemented here.

## Data contracts

Migration: `supabase/migrations/20261129013053_creator_workspace_foundation.sql`.

| Table | Scope and access |
| --- | --- |
| `workspace_experiences` | Organization PK, kind, revision, updated timestamp; current members may read their own metadata; owners write through RPC |
| `creator_profiles` | Organization PK, private JSON document, revision, updated timestamp; current organization owners only |
| `creator_profile_history` | Organization/revision unique, private JSON version, actor, timestamp; owner SELECT only; no direct client writes/deletes |

All tables enable RLS and explicitly deny direct authenticated/anonymous DML. `create_typed_workspace` is an invoker transaction reusing the existing organization/owner-creation function. `configure_workspace_experience` and `save_creator_profile` are public invoker wrappers over narrow private write capabilities. Those functions recheck the current caller/owner, lock the organization, validate allowed fields/options/amounts/URLs and compare expected revisions. The profile save additionally requires current Creator experience. No service-role application credential is introduced.

Experience does not confer a business-owner/manager/employee/operator/platform-admin permission. Existing owner/member membership remains authoritative. The same identity may own several typed workspaces; there is no copy or broad cross-tenant read. Future finer roles, invitations, sharing, recovery/MFA, retention and moderation remain launch dependencies. Current production remains operator-allowlisted.

## Setup and rollout

No new provider, model, API key or paid infrastructure is needed. Keep the current Supabase/Auth connection. Apply the additive migration to the intended database; never reset an existing database. For the repository's supported local Docker stack:

```sh
npm ci
npm run local:migrate
npm run dev -- --hostname 127.0.0.1 --port 3030
```

On a subsequently released Windows build: keep existing containers running, choose **Workspace → Update local database…**, then reload. Hosted Supabase requires the reviewed migration separately. Neither source updates nor desktop packaging move local data into hosted workspaces. Existing business screens retain a Business fallback when the new migration is absent; Creator/configuration screens display the database-update requirement.

Development remains on a branch stacked on the 0.4.0 foundation. Do not deploy Render, apply hosted migrations, publish profiles/installers, purchase services or activate communications/billing without approval. No hosted database changes or public profile publication were performed in this increment.

## Verification

```sh
npm run typecheck
npm run lint
npm test
npm run test:creator
npm run test:business-audits
npm run test:rls
npm run test:upgrade
npm run build
npm run test:e2e
```

The new unit suite covers private/self-reported defaults, forbidden administrator/public claims, safe links, bounded goals, editable milestones, export shape and role-aware navigation. Data API tests exercise owner/member/outsider/anonymous access, direct-write denial, transactional typed creation, no role escalation, stale/concurrent edits, invalid documents, private history, preserved CRM data and redacted activity logs. An isolated old-schema upgrade test verifies transactional migration and byte-for-byte CRM preservation. Desktop/mobile browser checks create a Creator workspace, save/export a profile, change experience, retain export, create Agency under the same login, deny active-workspace query overrides and switch back without losing data. CI also runs existing CRM/import/acquisition/pipeline/navigation regressions and the production build.

Observed results and CI links are recorded in the development PR. Browser checks emulate mobile Chromium; they are not a native iPhone app certification. Public moderation/sharing, verified opportunity legitimacy and real paid outcomes are not claimed.


CI reliability: the public ECR registry returned `Data limit exceeded` on two attempts. The Linux test job now preloads the official Docker Hub GoTrue/PostgREST mirrors by immutable linux/amd64 manifest digest before assigning the existing local-stack tags. The pinned manifests’ configuration hashes (including root filesystem layer identities) were compared against the already-used ECR images and matched. Docker verifies the content-addressed pull; this does not rely on image-ID formats that vary between legacy and containerd image stores. Compose defaults, database/Auth versions and local user configuration are unchanged. A mirror pull or digest failure stops CI rather than silently using another image/version.
