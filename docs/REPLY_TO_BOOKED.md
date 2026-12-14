# Reply-to-Booked • 0.8.4

Open [Replies & Warm Leads](https://irrelevant-os-personal.onrender.com/dashboard/replies) as the agency workspace owner. This release uses the existing CRM, the Meeting Scheduled stage and the Booked queue. Apply `20261214020000_reply_to_booked.sql` once after the three 0.8.3 migrations on a self-hosted backend.

## Connect Google

Use [Google integration setup](GOOGLE_INTEGRATION.md) for each runtime. The hosted Web redirect is `https://irrelevant-os-personal.onrender.com/api/integrations/google/callback`. Windows uses the installed client's loopback redirect. Check the Google Cloud consent audience, test users and any required restricted-scope verification before relying on Gmail access. Supabase login alone does not grant mailbox access.

In Connections, save a verified sender name, address and mailbox. Choose the additional Gmail replies permission and approve both Gmail read-only access and Calendar events. Check Verify Connection. The owner-only Google status endpoint should show connected and both has_reply_scope and has_calendar_scope true. Basic 1-to-1 sender consent remains available separately. Leave automatic campaigns disabled.

## Operator walkthrough

1. Use a dedicated mailbox for this organization. Check Replies reads up to ten tracked outbound references plus twenty inbox threads with Spotlight in the subject per page. It stores the latest inbound plain text per thread, up to 50,000 characters, including unmatched messages. Body attachments are skipped. Oversize or unreadable Google responses count as errors. Review Gmail directly for incomplete checks and unrelated subjects. No background inbox scanner runs.
2. Match unassigned messages through Unmatched. Verify the sender and the matching business before attaching. Interested moves to Needs reply. Not now schedules a future date. No thanks and Wrong contact suppress the sender. Wrong contact keeps a reminder to find another contact. Permanent delivery failures suppress a matching previously sent recipient. Temporary failures leave the schedule unchanged.
3. Open the thread in Warm leads or All replies. Only verified audit observations prefill the draft. Enter a complete visit address. Find visit slots checks the connected primary calendar for the next 14 days. Monday–Friday hours are 9–5 Eastern and Saturday hours are 9–1. Sunday is closed. Each 15-minute visit has 60 minutes of travel clearance on each side. The Corry service area is a city list. Verify the drive time manually.
4. Insert slots, review the exact sender, recipient, subject and body, then approve one reply. Existing sending controls and the five-attempt daily safety limit apply. A changed payload requires fresh approval. Check Gmail Sent and the outreach log if delivery is uncertain. Never retry an uncertain message automatically.
5. After agreement, select the agreed time and confirm the visit. Phone & manual also works without a Gmail thread. The Calendar event uses a one-hour popup reminder and sends no guest invitations. If uncertain, Check Calendar & retry if missing first searches by booking ID and time, then summary and time. Cancel in Google Calendar and use Verify cancellation before rebooking.

## Validation

Use a disposable local stack and synthetic data for `npm run test:replies`, `npm run test:upgrade` and `npm run test:e2e -- tests/e2e/replies.spec.ts`. Never point test fixtures at the hosted database. For live acceptance use an operator-controlled inbox, explicitly approve a single message, verify the same thread and saved IDs, and confirm only a test visit. Real consent, delivery and calendar writes are separate from automated checks.
