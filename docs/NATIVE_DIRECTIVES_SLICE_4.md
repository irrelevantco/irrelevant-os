# Slice 4 — native directives

This is the current Slice 4. `SPOTLIGHT_SLICE_4.md` describes an older, retained Spotlight UI/template increment; it is not this roadmap's Slice 4 specification.

Open **Workflows** for four entry branches: Leads, Drafts, Content and Growth. Company & System Services retains the company/setup paths and an owner-only **Memory & Directives** panel. Existing detail routes and prospect-carrying workflow rails remain. Industry/area filters on Leads are actual server query filters. `/dashboard/playbook?tab=calls` selects Follow-Up Calls, including when changing the URL from another Playbook tab.

## Organization memory and deterministic rules

`public.agent_memory` has one active asset per organization: `organization_id`, `asset` JSON, optimistic `revision`, `updated_by` and `updated_at`. The asset contains the five supplied Erie operating directives verbatim, target areas/industries, three editable audit checks, manual/automatic-preparation mode and a daily limit of 1–25. Existing assets are not overwritten on reads; existing private author-specific chat memories remain unchanged. An owner can edit the structured rules; free-text guidance is retained for review, not interpreted as executable instructions. No memory change trains model weights.

`src/lib/agent/directive-engine.ts` is the server-only boundary over deterministic `directive-core.ts`. `directive-server.ts` loads authenticated workspace data through `directive_control`. The API is `GET/POST /api/agent/directive`: owner-only, same-origin POST, bounded JSON, no-store, no caller-supplied organization. Database authorization and RLS independently prevent cross-organization reads/writes. Only the guarded function can update the asset; direct client writes are not granted. Save uses a revision check and records an audit event.

The four intents are `route`, `suggest_leads`, `create_plan`, and `migration_plan`. Routes come from fixed in-app destinations with supported encoded industry/area filters. Migration plans only describe the existing import/deduplication and additive-schema review process. They do not execute SQL, shell commands, imports or deletions. Plans use live counts and the smaller of the saved limit and remaining existing job/dispatch allowances.

Lead ranking considers at most 200 eligible records and returns at most ten, with stable ID tie-breaking and explicit reasons. The database excludes contacted, closed, deleted, suppressed and unresolved-dispatch leads. Geography and industry use saved rules. Audit boosts require a saved verified observation mentioning a relevant saved check and a negative marker; this is a simple heuristic, not a fresh website audit or quality score. A recorded syntactically valid URL is not proof of an active/verified website. The guide does not browse. Sources must be checked manually.

## Native preparation, manual sending

**Prepare native drafts · no model needed** and the Memory panel's prepare button create up to 25 bounded, idempotent daily requests in the existing Playbook jobs. A short server loop claims one at a time and synthesizes neutral invitations and explicitly unverified checklist prompts. Existing review/draft/business revision guards protect accepted proposals. Missing research dates remain null; they are never fabricated. The checklist prompt must be replaced before its verification checkbox becomes available.

Native and Ollama Playbook requests share the daily cap and one-active-request lock. Generic acquisition workers do not consume them, and local Ollama workers exclude native jobs. No paid fallback, autonomous browsing, video rendering or provider retry occurs. The existing Ollama/manual chat remains available separately for optional prose work, with its existing PC/runtime requirements.

The toggle is **Automatic campaign preparation / Manual**, not automatic sending. Saved automatic mode can prepare native templates between 8–9 AM America/New_York while an authenticated visible workspace is open and Agent preparation is resumed. There is no always-on cron, sleep/wake guarantee or PC-off rendering. Mode/hour/pause checks are server-side; reloads/polls cannot exceed the shared daily batch cap. Interrupted queued native work can be continued explicitly with Prepare; uncertain sends are never retried. Setting Manual stops future automatic preparation; it does not pretend to recall an in-flight request.

Every email still uses Slice 2's exact saved-payload approval and single-send path. An additional serialized organization cap limits dispatch starts to the saved maximum (never over 25) per New York day, conservatively counting failures/uncertainties. Existing stricter Gmail/shared quotas remain. Legacy seven-day policy authorization stays false.

## Interface and checks

The bottom-center dock defaults to structured Native guide output. **Open chat composer** explicitly selects the existing conversation UI. It remains hidden on the main chat page to avoid duplicate composers. Idle opacity is 0.45; hover/focus/tap restores 1.0 over 200 ms. Expanded text uses a solid charcoal surface, 16 px controls/body text, 48 px controls and visible focus. Reduced motion removes the fade. No new animation changes layout properties.

Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:directives`, existing outreach/Playbook/upgrade checks, and `npm run test:e2e -- tests/e2e/directives.spec.ts tests/e2e/guided-workflows.spec.ts tests/e2e/playbook.spec.ts`. Browser fixtures cover the four branches, saved mode/revisions, structured route cards, zero chat calls, 390×844 overflow/text/target geometry, and calls-tab routing. These are synthetic/emulated checks, not physical PC/iPhone or live Gmail certification.

This implementation adds no model dependency or paid service. Existing Render/Supabase resource limits still apply; $0 extra spend is not a promise of unlimited throughput.
