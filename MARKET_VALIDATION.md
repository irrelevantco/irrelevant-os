# Market validation and demand feedback

Use CRM → Business audit → Owner interview/reported problem → Authorized demand sample → Scoped service proposal → Tracked delivery and outcome. Each step should retain a source, date and accountable operator. Source attribution is not independent verification: marking a finding verified is a human attestation, not an automated factual guarantee.

## Implemented records

An audit links to an active lead and business. It records one primary finding in each of Revenue, Expenses, Workforce, Operations, and Ownership/Infrastructure. Each finding has observation, recommendation, URL or owner-interview citation, date, verification, confidence, optional 0–4 operator rating, priority, difficulty, suggested service, optional monthly impact range and calculation assumptions. Private interview notes stay out of the client report. Manual approval applies to a saved revision; edits invalidate it.

A reported problem links to a CRM business and optionally its audit. It records industry from the CRM, region, reported business size, problem/category/theme, frequency, current solution, optional reported monthly expenditure/willingness to pay, optional economic range/assumptions, requested features, sales/implementation outcomes, report date and interaction evidence. The operator must attest that the business reported it. Manual corrections create new revisions and history.

## Authorization and interpretation

- Aggregation is off by default. Record the business's authorization before opting a problem into internal anonymous counts for the organization.
- The dashboard groups manually classified themes/category/industry/region, showing up to 30 highest-count groups. It counts distinct businesses and reports separately. Repeating a problem entry does not create a second business in a group.
- The sample consists of authorized reporting businesses, not all contacted businesses, audited businesses or the regional market. No cross-tenant intelligence or public directory is implemented.
- Unknown spending or willingness to pay stays blank/null, not zero or a confirmed budget. An entered amount remains a business-reported statement until verified through the appropriate commercial process.
- Health scoring requires five verified, rated categories; partial coverage is unscored. The score is a transparent operator rubric, not a scientifically validated business/credit/employee assessment.
- Potential revenue and savings are estimates with explicit assumptions. Do not add overlapping ranges, imply guaranteed results or treat proposed pricing as a signed agreement.

## Interview and pilot workflow

1. Obtain permission to discuss the workflow; ask the owner to describe the problem, frequency, present process and desired result.
2. Record evidence/date and distinguish observations, self-reports and hypotheses. Keep unnecessary employee/customer personal information out of these business-level notes.
3. Ask about current costs and budget only where relevant; leave unanswered fields unknown.
4. Confirm permission for internal aggregated learning. Declining aggregation does not prevent recording a private authorized interaction or receiving service.
5. Agree a bounded pilot scope and baseline. Track delivery time, provider spend, infrastructure/support cost and observed outcomes; the full cost ledger is still a next-phase build.
6. Correct the record as sales and implementation develop. Reassess what to build from repeated authorized problems, not from unverified imported audit hypotheses.

Next validation: interview independent owners across the initial PA/NY market, record actual responses without inventing target counts, select one recurring problem, scope a supported paid pilot and verify payment/outcomes separately. No customer success, budget, conversion or revenue claim is seeded by this feature.


## Creator supply and founder pilot

The Creator foundation records private owner-reported skills/services, region, availability, proposed rates, interests, goals and milestone notes. None is automatically verified or aggregated into the business-demand dashboard. Goals are not earnings, availability is not reliability and proposed rates are not contracted compensation.

Use [PILOT_PROGRAM.md](PILOT_PROGRAM.md) for the N A R Y founder trial. Only authorized work/credits should be entered; development uses explicitly synthetic fixtures. Future supply-gap analysis needs separate participation/aggregation authorization and public/shared-field controls. A shortlist, introduction, application or paid membership is not evidence of a completed paid project. Preserve business interview permission and no cross-tenant intelligence by default.
