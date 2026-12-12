# Changelog

## 0.8.0 — Company-shaped workspaces

- Guided company setup with business and local-service types, priorities, team size, website profile and configurable navigation (visibility, pins, labels, groups and ordering).
- Separate service jobs, production orders, staffing applicants and staffing clients, with private owner-scoped records and contextual guidance.
- Optional operator-approved website admission: confirmed email plus DNS/meta-tag control proof, account-bound signed attestations, assigned operator portal, and database-enforced license suspension. Requires intentional server/database configuration; no customer domains or operator roles are seeded by migrations.
- Private CUT/Ronin creative reference imports, multi-document bundles, duplicate protection and new-clip aspect-ratio profiles. No missing Ronin engine or model training is claimed.
- Editable public-site branding suggestions, company accent badge, licensed Engineer Hand setup accent, logo/grid processing states, directional route/setup transitions and reduced-motion alternatives.
- Muse account/API limitations explained in model settings; existing Ollama/ChatGPT/API contracts remain unchanged.


## 0.7.5 — Guided paths and readable glass

- Added five click-by-click workflow branches with contextual Previous/Next/return links. Research, drafts and meeting preparation retain the selected prospect under the current organization.
- Made Studio views navigable with Back/Forward, retained tool state and grouped six production tools into four categories.
- Grouped settings into five expandable sections, with direct access to the existing Agent configuration dialog.
- Refined the workspace with rounded glass surfaces, readable fields, pill actions and transparency/contrast fallbacks.
- Added a bounded hosted-app compatibility check and clear guidance for company websites versus OS workspaces.
- Documented a future client portal and supplied a Framer handoff prompt. Client login roles/sharing remain unimplemented; no Framer site, billing, campaign or schema change is activated.

See [the flow audit](docs/GUIDED_WORKFLOWS.md).

## 0.7.4 — A clearer workspace

- Put live metrics and one contextual next action first; fold inventory and pipeline details.
- Open iR Agent on demand, preserve unsent text and restore keyboard focus.
- Simplify mobile outreach with separate writing, evidence, delivery and contact-history sections; keep all approval checks.
- Compact Grow and advanced navigation; reduce route motion and startup delay.
- Batch independent authenticated shell reads. No schema changes, emails or campaign activation.

See [the usability audit](docs/UX_AUDIT_2026-12-12.md) for evidence and scope.

## 0.7.3 — Spotlight first / Slice 4

- Grow now links the existing research, drafts, meetings, Studio and audit workflow in order, with real CRM/project counts and inline pitch/offer references. No new Spotlight persistence is implied.
- Unified sidebar navigation retains the four existing groups and Company/Creator destinations; removed duplicate sidebar and Company task navigation.
- Replaced Pipeline at a glance with one Spotlight queue, actual CRM status counts, earliest pending follow-up and Qualified-first research links. Command center KPIs stay unchanged.
- Added all seven supplied Spotlight templates verbatim, Zod validation, explicit verified-observation selection and editable draft-only copying. Identity, review, exact-message approval, suppression and sending gates remain unchanged.
- Founding Member conversion wording is reference copy only. No migration, billing, membership, communication or automation activation is included. See docs/SPOTLIGHT_SLICE_4.md and verify.json.

## 0.7.2 — Local business-assistant profiles

- Added a downloadable, manifest-pinned Qwen3 8B profile and smaller 4B Instruct alternative, company/audit guidance, Apache license, explicit Windows setup and a connectivity/GPU-placement check. No model weights are included in the installer.
- Added authenticated local warm-up and model capability checks. Remote aliases/cloud tags are rejected; local inference disables thinking, bounds output and uses a 75-second deadline below the existing 90-second concurrency lease. Paid-provider limits and approvals remain unchanged.
- Added private reviewed-example preparation with validation, deterministic train/holdout splitting and synthetic evaluation cases. This prepares data; it does not fine-tune weights or learn automatically from interactions.
- No migration, hosting-plan change, campaign, external message or paid model use is included. Actual RTX 3070 speed and model quality must be evaluated on the operator PC.

## 0.7.1 — Guided connection, Studio setup and company memory

- Unavailable providers now open setup with runtime/billing explanations and save guards. ChatGPT model catalogs load after consent and when reopening settings; empty/error states remain explicit.
- Added an owner-only public connection download and validated JSON import in Windows setup. Reuse the same hosted backend/account for PC features without an old environment file; no session, password or model token is exported.
- Added a three-step walkthrough inside Studio, an explicit local-worker check and direct Overview Studio links. Existing native editing/rendering stays in the Studio tab; fresh runtime installation and phone limits are explicit.
- Added editable company-direction, operating-principle and future-ecosystem memory starters. The latest company-direction note accompanies model turns within the four-note bound. Saving stays explicit and never grants action permissions.
- Clarified Business/Creator use through one login and isolated workspaces; documented staged CUT/+ architecture in ECOSYSTEM.md. No new schema, paid provider, campaign or unfinished marketplace is activated.

## 0.7.0 — Conversational Agent, personal ChatGPT plan and motion craft (2026-11-29)

- Added an eligible personal Windows ChatGPT-plan connection with browser OAuth, signed identity/PKCE checks, OS-encrypted scoped credentials, account/model selection, renewable-session sign-out, live plan status and usage links. The launcher disables separate API-key billing. No credentials are copied from ChatGPT/Codex or synced to the hosted app. See [CHATGPT_PLAN.md](docs/CHATGPT_PLAN.md).

- Added one app-wide composer and private persistent chat with real workspace metrics, configurable Ollama/OpenAI streaming, explicit owner notes and bounded read/proposal tools. The default workspace guide is transparently rule-based; no weights are trained or bundled.
- Preserved existing manual research, discovery, outreach, campaign and meeting controls at `/dashboard/agents/workflows`. Proposals require a click; email/campaign approval stays outside chat.
- Added six author-and-owner-scoped RLS tables, idempotent turns, response leases, one-time action claims and serialized finite paid allowances. Paid API use is off by default, without automatic fallback or retry.
- Put Command center and real KPIs first. Added reduced-motion-aware focus glow, opt-in letter pop, binary controls, tooltip/menu/dialog/drawer presence, real-number updates, toasts, shared pills and module/starters galleries. Removed routine card/button scaling and cold-shell choreography.
- Added transport, privacy, RLS, allowance, additive-upgrade and responsive browser coverage. See [the A–E motion specification](docs/MOTION_LANGUAGE.md) and [Agent setup](docs/IR_AGENT_CHAT.md).

Migrations: `20261129153910_agent_chat_workspace_memory.sql` and `20261129165914_chatgpt_personal_plan.sql`. Publication status and installation instructions are recorded in docs/PERSONAL_RELEASE_NOTES.md.

## 0.4.1 — Creator shared foundation (development, 2026-11-28)

- Added Business/Creator/Agency experiences under the existing identity, membership and mobile workspace switcher, with no self-assigned platform-administrator role.
- Added private creator professional/onboarding drafts, self-reported credits, availability, proposed rates, goals and manual milestone/progress tracking.
- Added owner-only JSON export independent of paid membership and current workspace kind, expected revisions, concurrent-edit protection and private history.
- Preserved current CRM, audit, outreach and payment boundaries; no profile, opportunity, installer, campaign or billing plan was published/activated.
- Added the creator/network/marketplace/matching/membership/community/pilot documentation and kept the business-first revenue backlog in place.
- Added creator Data API/security and desktop/mobile flow tests, plus old-schema updater coverage.

Migration: `20261129013053_creator_workspace_foundation.sql`. No new credentials or provider dependency. Public profiles, marketplace, matching, full creator roles, CUT integration and regulated financial features remain future stages. See [docs/CREATOR_FOUNDATION.md](docs/CREATOR_FOUNDATION.md).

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
