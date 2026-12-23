# PR 7 founder and client handoff

Nate is the first recipient. Use only the isolated PR preview and the approved staging project in [the staging handoff](NEON_STAGING.md). Keep the production gate closed. No production credentials, customer lists, automatic signup, wildcard origins or live payment tests.

## Operator configuration

| Purpose | Names | Scope |
|---|---|---|
| Database | `NEON_DATABASE_URL`, `NEON_DIRECT_DATABASE_URL` | Pooled for ordinary operations. Direct for the migration runner only. Both must identify the same staging branch. |
| Session | `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` | Same branch. Independent signing secret. Disable public registration and enable magic links. |
| Portal | `WEBSITE_STAGE`, `APP_URL`, `WEBSITE_ORIGIN`, `WEBSITE_RATE_SECRET` | Explicit preview stage and exact HTTPS origins without trailing slashes. PR 7 serves both pages on one origin. Keep Render’s service flags intact. |
| Mail | `WEBSITE_NOTIFY_TO`, `WEBSITE_MAIL_FROM`, `RESEND_API_KEY` | Founder inbox, verified sender and restricted sending credential. Managed Auth sends the separate sign-in link. |
| Individual approval | `PORTAL_INVITE_EMAIL`, `PORTAL_COMPANY`, `PORTAL_PLAN`, optional `PORTAL_CAPTURE_ID` | Nate enters the approved details privately. Select an approved non-demo plan. Omit the capture for a fresh founder account. Use the matching request reference for transfer. |
| Separate static build | `PORTAL_ORIGIN` | PR 7 supplies the public destination to the website build. No keys enter static files. |

## Handoff

1. Confirm the exact PR origin in managed Auth and the full migration ledger. The approved direct run and repeat were completed on PR 7. Future migration changes require a new review. No migration runs on normal builds.
2. For the founder, use a fresh workspace unless an approved matching profile exists. For a client, open `/spotlight/index.html`, build a package, claim the free Spotlight and give a preferred time and email. The request records a scheduling preference. The team confirms the booking. Check the actual notification, package and contact. Finish workspace setup on the same page to save the profile. Plan choice and free Spotlight confirmation remain separate. A telephone-only request supports a callback. It cannot match a workspace invitation. Do not change its contact, reassign an existing account or use the founder for first-time transfer.
3. Review the company and plan before inviting. From an authorized preview runtime with the repository and dependencies, run `node --import tsx scripts/provision-portal.ts --invite`. This records approval for 24 hours. It cannot reassign an account. Repeating an expired pending approval requires the same details. Keep managed signup disabled.
4. Create or verify the matching identity in managed Auth on the staging branch. Run `node --import tsx scripts/provision-portal.ts --notify`. This sends an invitation only for the exact pending approval and existing identity. The provider deduplicates retries for the same invitation. Check actual delivery separately.
5. The recipient opens `/portal`, enters the invited address and opens the emailed sign-in link in the same browser. After verification, first redemption creates the workspace and applies the matched profile. Confirm the company and modules, Command, Playbook, Leads and Pipeline. An empty new business list is expected. Do not use another person's mailbox or session.
6. Remove transient approval settings after handoff. Membership and future access use the recorded invitation and active plan. Do not send login links or credentials in chat.

## First-time transfer and return checks

1. Use a genuine approved first-time recipient. They build their own package, enter their intended sign-in email at question 4 and request a date and time in Eastern time or choose Flexible at question 6. A request does not reserve a slot. They finish the four demo tasks and choose their plan or just the free Spotlight. Neither choice grants access.
2. The operator uses the reference in the actual request notification for `PORTAL_CAPTURE_ID` and supplies `PORTAL_INVITE_EMAIL`, `PORTAL_COMPANY` and the independently approved `PORTAL_PLAN` privately in the isolated preview runtime. Run `node --import tsx scripts/provision-portal.ts --check-transfer`. This read-only check prints status only. Stop if contact, account or capture do not match. Free Spotlight alone never authorizes a paid invitation.
3. After individual approval, follow steps 3–5 above. Run the check again after redemption. Verify **Profile linked to owner workspace**, then check the saved name and Custom tabs in Workspace. Remove transient settings after handoff.
4. Separately, an existing founder can open [Workflows](https://irrelevant-os-personal-pr-7.onrender.com/portal?view=workflows&card=workflows) signed out, request a fresh link and open it in the same browser profile. Verify the first authenticated page is Workflows, then return to Command and confirm card 06. Report status only.

## Production gate

Require Nate’s successful preview login, real delivery and capture evidence, the [remaining CRM review](NEON_CRM_AUDIT.md), Dennis audit and explicit approval for merge and production deployment. A separate implementation must replace preview-only routing and staging guards with a reviewed production configuration. Verify the intended production database and migration plan, backup and rollback, tenant isolation, existing data and exact production Auth origin under separate approval. Use independent production credentials and origins following the names above. Do not copy staging identities, data or secrets. Keep the production Supabase and AYRC systems intact until a separate cutover decision.
