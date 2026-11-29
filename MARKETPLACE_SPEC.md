# Opportunity marketplace specification — planned

No public opportunity listing, paid offer, application or marketplace transaction is enabled in the shared-foundation increment. These are acceptance requirements for Stage B/C, not implemented screens or seeded opportunities.

## Records

An opportunity must identify its posting organization, source/provenance, title, category, description, compensation type/range/currency, required deliverables, eligibility/experience, geographic or remote requirements, deadline/timezone, content usage rights, payment terms, verification status, publication/moderation state and revision. Distinguish paid fixed-fee projects, sponsored work, commission/affiliate arrangements, unpaid collaborations and speculative opportunities. Unknown compensation stays unknown; do not infer a budget from a business audit estimate.

Categories include UGC, sponsored content, brand partnerships, video/photo, web/design, music/audio, social services, freelance/affiliate/performance work, local business projects, collaborations, employment, performances and music placements. Use configurable classifications rather than forking the application by industry. Employment must not introduce automatic hiring or protected-characteristic judgments.

An application records the applicant workspace, opportunity/revision, submitted materials, explicit sharing authorization, status and timestamps. Save, withdraw, shortlist, decline and accept are distinct, auditable transitions. Applying does not award a contract or execute payment. Preserve a private applicant view without enabling applicants to read competitors' applications.

## Gates and dependencies

1. Complete appropriate business/creator account lifecycle and moderation capabilities.
2. Review the poster, provenance, compensation classification, rights and terms before publication. A moderation review does not guarantee legitimacy or payment.
3. Scope public fields and application attachments. Require authorization before sharing a private audit, client contact, creator rate or portfolio material.
4. Implement participant RLS, revision-bound submissions, idempotent application transitions, abuse/rate limits, reporting/blocking and moderation history.
5. Link accepted scope, signed agreement, deliverables and verified provider payment events through shared commerce/delivery infrastructure. Never treat a redirect or self-reported Paid stage as settled funds.

No regulated escrow, holding customer funds, live payouts or marketplace fees are part of this build. Validate supply, demand and supported delivery before enabling transactions. See [MATCHING_ENGINE.md](MATCHING_ENGINE.md) and [MEMBERSHIP_MODEL.md](MEMBERSHIP_MODEL.md).
