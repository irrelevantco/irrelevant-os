# Website and portal preview on Neon

Review the [existing staging target](NEON_STAGING.md) first. Everything below applies only to an isolated Render PR preview. No production database, client data, live payments or real customer addresses are permitted. Use a PR title containing `[render preview]`. Keep automatic deployment off. The static service is configured separately by `website/render.yaml`.

## Settings

| Where | Names | Purpose |
|---|---|---|
| Portal preview only | `WEBSITE_STAGE`, `APP_URL`, `WEBSITE_ORIGIN` | Select preview mode. Use the HTTPS portal and static origins respectively, without trailing slashes. Render must report a PR preview through `IS_PULL_REQUEST`. |
| Runtime only | `NEON_DATABASE_URL` | Pooled connection for the portal, manual invitation and smoke test. |
| Migration runner only | `NEON_DIRECT_DATABASE_URL` | Direct, unpooled connection to the same branch and database. Required with no fallback. |
| Portal preview only | `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` | Same-branch Auth endpoint and independent cookie signing secret. |
| Portal preview only | `WEBSITE_RATE_SECRET`, `WEBSITE_NOTIFY_TO`, `WEBSITE_MAIL_FROM`, `RESEND_API_KEY` | Independent random rate-limit secret, Nate’s controlled test inbox, verified test sender and restricted mail API key. |
| Manual invite and portal | `WEBSITE_TEST_RECIPIENT`, `PORTAL_INVITE_EMAIL`, `PORTAL_COMPANY`, `PORTAL_PLAN`, optional `PORTAL_CAPTURE_ID` | Both addresses must match the approved test account. Only the configured test recipient can enter the portal. Use an email capture for returning owners. |
| Optional portal sandbox | `PAYPAL_SANDBOX_ID`, `PAYPAL_SANDBOX_SECRET`, `PAYPAL_SANDBOX_WEBHOOK_ID` | Sandbox signature verification only. Leave unset for mock smoke tests. |
| Static site only | `PORTAL_ORIGIN`, optional `PAYPAL_INVOICE_URL` | Public HTTPS preview origin and optional sandbox link. Never give the static service database or email credentials. |

Remove inherited Supabase settings including `SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_URL` from this preview. Production settings remain untouched. Do not override Render’s service flags to force the guard open.

## Hosted verification after separate approval

Do not run these commands during configuration review. After approval, use the Render preview service shell at the repository root with dependencies including tsx installed. Do not supply secrets as command arguments. Never run during a production build.

```sh
node --import tsx scripts/neon-migrate.ts --apply
node --conditions=react-server --import tsx scripts/neon-smoke.mjs
```

The runner locks each migration transaction and records a digest in auth.preview_history. Expect 37 migrations plus one compatibility entry. It stops on changed checksums and reports the filename and safe SQLSTATE. Re-running on the same branch skips matching files. Stop for review if existing roles or schemas conflict. Do not drop existing objects. Only the shim adds the auth profiles, invitation records, session table, UID and JWT helpers and restricted roles. The 37 Supabase migrations stay unchanged. The project owner installs pgcrypto through the existing SQL.

The smoke script uses prefixed synthetic captures and identities, mocked mail and PayPal, actual SQL and transaction-local role changes. The entire dataset rolls back even when an assertion fails. Look for the rollback confirmation. Run against a quiet synthetic branch because existing abuse limits apply. The tests compare 1,407 leads, two stages and 1,407 drafts across workspace edits. The stale revision test is sequential. It does not simulate two simultaneously connected editors or prove that pre-existing drafts survived an upgrade.

For local PGlite checks install the separate dependencies with `npm install --prefix tests/website --ignore-scripts`, then run `node --conditions=react-server --import tsx tests/website/check.mjs`. For mobile browser checks, build the static service with the loopback portal on port 3432, serve website/dist on loopback port 3431 and run `node tests/website/mobile.mjs` with Chromium. The browser test intercepts capture.

## Real preview invitation

1. Use an approved synthetic test user in the Neon Auth console. Verify the exact portal preview origin is trusted before testing. Use Magic Link with registration off. Configure provider email rate limits and test delivery. Never invite clients. Scheduling collects a preferred time for staff confirmation.
2. For profile transfer, complete the website flow with that exact email. Verify one request, one notification across a retry, and a profile in private.website_demo_profiles. Set `PORTAL_CAPTURE_ID` to the receipt ID. Phone-only claims require separate identity verification and cannot use this path.
3. Choose launch, transfer, operator, portfolio or demo. Leave the capture ID unset for demo. Run `node --import tsx scripts/provision-portal.ts --invite`. This approves a pending invitation for 24 hours. A duplicate never overwrites an existing binding.
4. Open /login and request the managed link with the approved test email. Open the message in the same browser. The /neon page checks the verified email and binds the first approved subject atomically with workspace creation. Subsequent sessions must match that subject. The RLS preview displays the workspace, chosen modules and up to 25 leads. Demo membership expires 24 hours after first redemption. Use separate test identities for owner and demo. Rotating the recipient disables the previous test identity.
5. Confirm that an unapproved address, mismatched capture and expired demo cannot enter. Keep all credentials out of logs and screenshots. The smoke test never contacts the hosted identity or email provider.

This preview is a limited SQL-backed workspace view. The existing dashboard, Supabase Storage, session management, PWA and Electron have not been ported. Production activation requires a separate decision. Keep the signature link unchanged until the staging audit, mobile AutoFill, delivery, cross-device checks, Nate’s PayPal $1 test and release approval are complete.
