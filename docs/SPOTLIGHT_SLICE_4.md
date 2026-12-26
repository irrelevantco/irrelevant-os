> Historical Spotlight-first UI/template increment. Current Slice 4 is [Native Directives](NATIVE_DIRECTIVES_SLICE_4.md). Use the [locked roadmap](../ROADMAP.md) and [current schema inventory](REPO_RECONCILIATION.md); older status lists below are historical. Official Slice 6 is Reply-to-Booked, with Slices 7–8 future/out of scope.

# Slice 4 — Spotlight first

Implemented on `slice-4-spotlight-first` in the existing 0.7.2 application. The operator's follow-up authorized running/updating this slice in the cloud checkout rather than waiting for Windows-only diagnostics. No Windows FCC or local GPU validation is claimed. Later slices remain separate.

## Navigation and workflow

The sidebar uses one list with the original Workspace / Growth / Automation / Workspace tools groups, in that order. Grow is the single Spotlight home. Studio, Company and Workspace remain reachable, and the Company preset retains People / Schedule anchors. The redundant Your studio / All tools split is removed. Company’s duplicate top task row is removed; its payroll reference and schedule export remain beside the relevant forms. Import pagination, Agent settings tabs and Studio production controls remain because they are functional controls, not duplicate global navigation; Studio workbench changes are outside this slice.

Grow links to the existing Research → Outreach drafts → Calls & meetings → Studio → Audits/Offer routes. It creates no pages, pipeline stages or database schema. Pitch and Spotlight packages after delivery are collapsible references inside Grow, not a new tab set.

There is **no Spotlight stage enum** or persisted Film/Deliver/Listen pipeline in this repository. The real CRM enum remains: Discovered, Researching, Qualified, Ready for Outreach, Contacted, Replied, Meeting Scheduled, Audit Delivered, Proposal Sent, Won, Lost, Suppressed. Each appears once in the dashboard queue. We do not rename them to resemble an unimplemented filming tracker.

Counts are read with the caller's authenticated Supabase client and organization filter under existing RLS. Command center metrics are unchanged. The old Pipeline at a glance card is replaced by one Spotlight queue with real status counts, the earliest pending follow-up on an open lead, and up to five current Qualified leads, with a link to all when needed. It never substitutes the old two-qualified snapshot. The queue is a server-rendered current snapshot; the pre-existing KPI refresh remains unchanged.

Grow count definitions:

| Step             | Actual measured records                                                   |
| ---------------- | ------------------------------------------------------------------------- |
| Research         | Discovered + Researching CRM leads                                        |
| Outreach drafts  | Ready for Outreach CRM leads                                              |
| Calls & meetings | Meeting Scheduled CRM leads; not a claim that an invitation was sent      |
| Studio           | Owner-visible synced project labels; not lead, filming or delivery counts |
| Audits / Offer   | Audit Delivered + Proposal Sent CRM leads                                 |

Studio has no lead foreign key. Its count is explicitly labeled as project labels, and members see Owner only rather than a manufactured zero. Step counts are operational references, not an exclusive Spotlight funnel or conversion calculation. Errors do not substitute example counts. No revenue, MRR or conversion metrics are added.

## Template fidelity and use

The source is the supplied `spotlight-templates.json`, pack version 1.0.0, dated December 5, 2026 by the supplied Slice 4 prompt. Its original bytes are retained in `data/spotlight/spotlight-templates.json` (SHA-256 `4cf6fa0d9a7643003445da1979d108c21e7ca410aaca2d4fae3f53cec73140a2`). The companion PDF agrees with the Founding Member paragraph after PDF whitespace normalization. No template was reconstructed from memory or fetched from Foundable.

`src/lib/outreach/spotlight-templates.ts` contains all seven original bodies and subjects verbatim, validates metadata with Zod and derives the exact placeholders. This includes the additional enquiry-response tokens actually present in the JSON. The Founding Member conversion paragraph is present verbatim in the TypeScript body string and is tested against the original JSON. It is copy only: no subscription, entitlement, trial expiry, membership tracking or billing is implemented. New websites and larger work are quoted separately; member access is not OS access.

In the existing draft editor, choose Use a template. For an invitation, explicitly choose a recorded verified observation with a source URL, confidence and research date. Unverified import hypotheses are not passed to this control. Complete the other placeholders manually, then choose Copy into email draft or Copy into call script. Missing ordinary values remain visible tokens; no identity or business claim is invented. Missing verified detail throws. Copying replaces that textbox only. Edit the content, call script and follow-up date, then save separately. The call textbox retains its 6,000-character maximum and enforces a 60-character server/browser minimum. The email maximum remains 12,000 characters.

The optional template subject is shown as a reference. This slice does not add a subject database field or change the existing delivery subject, recipient, sender controls or send path. Saving a draft is not an approval or contact event. Exact-content approval, current approved Growth Review, saved sender identity, suppression, pause, quotas and provider permission continue to be checked by the existing server/database workflow. Templates neither enable sending nor activate an existing campaign.

## Verification and scope

`verify.json` records commands, baseline, results, source fidelity, actual stages, changed navigation and exclusions. New unit tests exercise copy fidelity, placeholders, evidence failure, missing identity, suppression and honest counts. Browser tests walk Grow → Research → draft → Calls & meetings with isolated synthetic local records, prove insertion does not save, then edit/save/reload, and confirm missing identity/review and suppression remain blockers. Existing import, RLS and acquisition regressions cover stale content/recipient approval and sending boundaries without contacting Google.

No new website-included promise or Foundable contact/address/login was found in active source surfaces. Historical public-reference links remain in `docs/OPERATOR_BUSINESS_MODEL.md`; they are not operational contacts or dependencies. Source-pack provenance mentions are retained as provenance only. No Foundable account or service is accessed.

No production fixture, reset, migration, external communication, paid provider, billing/payroll build, membership system or new Spotlight persistence is part of this slice. Local Windows model/FCC diagnostics, email connection setup, pitch-page expansion, CUT workbench changes, Agent/model changes and creator/network licensing remain later slices. Runtime release publication, if requested by the operator, uses the existing checked update workflow; deploying is distinct from implementing the source.
