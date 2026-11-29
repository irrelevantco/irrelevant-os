# iRRELEVANT OS — contributor instructions

Read README.md, PRODUCT_VISION.md, ARCHITECTURE.md, ROADMAP.md, SECURITY.md and docs/ARCHITECTURE.md before changes. Current implementation includes the CRM/acquisition foundation plus five-category business audits, owner-approved printable reports and authorized internal market-demand feedback. See docs/ENTERPRISE_FOUNDATION.md. Keep business-audit report approval separate from three-point outreach readiness and external communication permissions. Preserve the Next.js App Router + TypeScript + Tailwind + source-owned shadcn/ui + Supabase architecture. Framer hosting/CMS is not a dependency. The user-requested Motion client library powers the shared Studio UI; preserve reduced motion and transform/opacity-only animation.

- Business goal: roughly one new $3k–$10k service-industry engagement monthly, eventually $25k/year partnerships. These are goals, not claimed results.
- All business records belong to an organization. RLS is mandatory; never introduce application service-role bypasses.
- Authenticate server-side with `getUser()`, validate every mutation with Zod, derive organization from a validated membership. A cookie is a preference, not authorization.
- Keep API clients/secrets on the server. App Supabase sessions use the caller's JWT and HttpOnly cookies. No secret belongs in `NEXT_PUBLIC_*`.
- Keep notes and audit logs append-only. Preserve original source provenance; use notes for corrections/evidence.
- Never fabricate metrics, client revenue, testimonials, case studies, source facts, or audit observations. Explicitly distinguish estimates, observations, assumptions, and verified facts.
- Never send outreach, create live charges, change billing, publish, deploy, or buy services without the user's explicit authorization. Later agents must require approved artifacts and bounded budgets.
- Google tokens require authenticated encryption at rest and runtime/owner scoping. Current adapters require separate account setup; never represent disconnected integrations as live.
- Later job handlers require bounded retries, idempotency, cancellation checks and spending/rate limits.
- Keep changes accessible and responsive. Black/charcoal, off-white, restrained acid green; editorial headings and practical CRM tables.
- After meaningful changes, run typecheck, lint, unit tests and build. Run local API/RLS and Playwright checks for data/auth flows. Never run fixture-creating tests against production.
- Do not claim a planned adapter, approval flow, payment flow or static screen is complete functionality. Document partial implementation precisely.

Commands and setup are in README.md. `.env.local`, `work/`, `.next/`, and browser artifacts are intentionally untracked.

- Read docs/PROSPECT_BATCH_001.md for import/research contracts. Never convert supplied hypotheses or issue columns into verified findings. Only explicit owner approval of a current sourced review may enable Ready for Outreach. Preparation creates drafts only. The original manual sending workflow requires approval of the exact current recipient/message. The user has additionally requested a bounded campaign: an owner may explicitly approve the displayed sourced-v1 templates, sender identity, quotas and optional reply/meeting permissions for seven days. Only fully verified, owner-approved three-pillar reviews qualify. Preserve all pause, scope, revision, suppression, shared Gmail quota and unknown-outcome gates. Do not activate a live campaign during development. Read docs/ACQUISITION_ENGINE.md.
- Preserve original migrations; add versioned migrations without resetting existing organizations or data. Local startup uses port 3030; Windows and cloud databases are distinct.

- Read docs/AGENT_CONTROL.md and docs/PERSONAL_APP.md for preparation jobs, suppression, owner-only worker authorization and the portable Electron shell. Keep the renderer sandboxed with no Node integration. Never package .env files, local-owner credentials or service-role keys. Desktop setup accepts publishable/anon keys only. Git autodeployment is explicitly gated until commercial hosting is approved.

- Read CREATOR_ECONOMY.md, NETWORK_ARCHITECTURE.md and docs/CREATOR_FOUNDATION.md for creator workspace contracts. Experience kind is not an authorization role or paid entitlement. Preserve owner-only creator data, private/self-reported defaults, revision checks, portable export and the existing operator allowlist. Public profiles, matching, marketplace and $iRRE recognition remain staged work, not live features. Never seed fabricated founder/client credits or income.
