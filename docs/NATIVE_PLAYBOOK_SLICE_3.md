# Slice 3 — native daily Playbook

Open `/dashboard/playbook` from Growth → Playbook or the link on Grow. This requires Slices 1 and 2 plus migration `20261213110000_native_playbook.sql`. It uses the existing CRM, growth reviews, drafts, jobs and notes. Only a saved email-subject column is added; there is no second CRM, new paid dependency or separate service.

## Morning review

Select an installed local Ollama model in iR Agent settings and resume preparation. **Prepare Today's 25 Drafts** queues at most 25 uncontacted, unsuppressed leads with websites per organization/New York day. Existing daily limits still apply. Repeated clicks do not duplicate the batch. The suggested 8–9 AM routine is not an unattended cron job.

The PC processes one queued request at a time while Playbook is open. Web/phone can queue work and review saved results, but cannot reach PC localhost or run the model with the PC off. Generic acquisition workers exclude these local-only jobs. Pause after this draft stops before the next request; a failure stops the loop for review. Continuing is explicit. No paid fallback, model download or automatic model retry is introduced.

Public website capture reuses the existing bounded reader, robots/no-AI and SSRF protections. The local adapter uses the selected installed model, rejects cloud aliases, and keeps the existing 24 KiB prompt budget, 512-token output cap, 75-second inference deadline and no-retry policy. Model recommendations and the short Spotlight pitch remain unverified. Observations/source URLs are retained from capture rather than invented by the model. Actual GPU speed and model quality still need checking on the operator's PC.

The Morning Brief reports actual ready cards, pending calls and runtime-specific Gmail sender health. Cards show business/site, three editable audit points and the editable free 15-minute Spotlight invitation. Verify each source yourself, save edits, then review the recipient, subject, full email and sender/footer. The explicit checkbox and **Approve & Send in Gmail** reuse Slice 2's exact hash and single-message dispatch. Saving advances revisions and invalidates old approval. No footage, clips, rendering or posting is prepared before a prospect agrees.

Progress uses the actual deck size: `Card 1 of 25`, then `Card 2 of 25`; fewer ready cards show their real total. Editing freezes the session deck so preparation refreshes cannot discard unsaved work. Skip persists for the New York day without contacting/closing the lead. Refresh ready cards starts a new deck from current records.

## Calls and check-offs

Follow-Up Calls shows due/overdue dates in New York time, plus handled calls from today, with pagination in groups of 50 and an organization-wide pending count. Tap-to-call opens the device dialer only and records nothing.

- **No Answer / Left Voicemail:** log one operator-recorded outbound call and schedule the next Monday–Friday follow-up. Repeated request IDs cannot log another call.
- **Booked 15-Min Spotlight:** record the agreement and link to Calls & meetings for the actual agreed time. Early-stage leads move to Replied; advanced stages are preserved. No invented Meeting Scheduled record or Calendar invitation is created.
- **Not Interested:** log the outcome, close the lead, clear its follow-up and suppress further outreach. It is not falsely labeled as an explicitly requested opt-out.
- **Handled today:** an immediate optimistic check/uncheck saved in existing `lead_notes`. It does not create a call event or change the underlying follow-up date. Yesterday's check-off does not permanently hide tomorrow's task. Failed saves restore the visible state.

Evidence/drafts use their existing revision/timestamp guards. Completed job proposals cannot overwrite concurrent evidence, draft or business edits. Notes retain the database actor/timestamp; malformed unrelated note text is ignored. Every API/RPC operation checks the current owner and organization. Models cannot approve, send or create appointments. Legacy campaigns remain hard-disabled.

## Interface and validation

The new view uses charcoal/lime CSS, at least 16 px body/input/button text, at least 48 px buttons, native controls, keyboard tabs and visible focus. Transitions animate only transform/opacity, and reduced motion disables them. Gmail metadata refreshes every 30 seconds while visible; it does not contact Google or refresh tokens. Unavailable status does not imply a healthy connection.

Checks: `npm test`, `npm run test:playbook`, existing outreach/RLS/upgrade regressions, and `IR_DISABLE_DEV_CACHE=true npm run test:e2e -- tests/e2e/playbook.spec.ts`. The browser fixture covers 25-card progression, inline edits producing a new hash, call check-offs, no fabricated call event, 390×844 geometry, 16 px text and 48 px targets. These are emulated browser checks, not physical iPhone/GPU certification. Synthetic fixtures do not call real websites, models or Gmail. Source delivery is separate from deployment and real PC/model validation.
