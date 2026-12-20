# Website and portal preview

The static source is the Dec 19 Muse v4 export. Embedded images and videos are deduplicated under `website/assets/os`. The card backgrounds use the supplied liquid graphic. The browser keeps its unlock and claim key in memory. The scheduling field collects a preferred time or Flexible. Staff must confirm availability. No calendar reservation is made.

## Preview configuration

Use the separate `website/render.yaml` blueprint only after approval. Its path is relative to the repository root. Select the stacked branch, keep auto-deploy off and use manual previews. Include `[render preview]` in any PR title. The existing portal service remains separate. Never copy production credentials into a preview.

* The static build takes only `PORTAL_ORIGIN` (the HTTPS portal preview origin without a trailing slash) and optional `PAYPAL_INVOICE_URL` (public PayPal link only). Sign in opens /login. The invoice copy action works without the link.
* Use a dedicated staging project. Verify the project identity before applying migrations. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `APP_URL` for the portal preview. Set `WEBSITE_STAGE` to preview. `WEBSITE_STAGING_SUPABASE_URL` must match the portal database origin. Supply `WEBSITE_STAGING_SECRET_KEY`, `WEBSITE_RATE_SECRET`, `WEBSITE_ORIGIN` (exact static site origin), `WEBSITE_NOTIFY_TO`, `WEBSITE_MAIL_FROM` and `RESEND_API_KEY` on the server. Use controlled test inboxes. On Render the API also requires a PR instance with `IS_PULL_REQUEST` true.
* Configure the PayPal sandbox webhook at /api/website/paypal with `PAYPAL_SANDBOX_ID`, `PAYPAL_SANDBOX_SECRET` and `PAYPAL_SANDBOX_WEBHOOK_ID`. Only sandbox signature verification success can record an event. Events never create accounts.

## Synthetic checks

Install the repository dependencies first. From the repo root run

```sh
npm install --prefix tests/website --ignore-scripts --no-audit --no-fund
node --conditions=react-server --import tsx tests/website/check.mjs
PORTAL_ORIGIN=http://127.0.0.1:3432 node website/build.mjs
python3 -m http.server 3431 -b 127.0.0.1 -d website/dist
```

From a second terminal run `node tests/website/mobile.mjs` with Playwright Chromium installed or set `CHROMIUM_PATH`. The browser test intercepts capture. The database test runs the same synthetic payload through the handler and real SQL on disposable PGlite with simulated Auth, mail and PayPal. Neither verifies staging.

In staging, submit one synthetic claim and repeat the same request with the same idempotency key. Check one private.website_requests row and one notification. Check that an empty time blocks Spotlight and that the four tasks reveal the recommended tier. Verify both decisions on separate claims in private.website_demo_profiles. The profile update window is 24 hours. Treat these choices as leads only. They confer no entitlements. Avoid logging claim keys or personal details.

## Manual invitations

Run `node --import tsx scripts/provision-portal.ts --invite` only with staging credentials, mail configuration, `PORTAL_ORIGIN`, `PORTAL_COMPANY`, `PORTAL_PLAN` and matching `PORTAL_INVITE_EMAIL` and `WEBSITE_TEST_RECIPIENT`. Use a fresh test address. Plans are launch, transfer, operator, portfolio or demo. License is inquiry-only. No license keys are issued.

For a returning prospect, verify identity and consent manually. Supply `PORTAL_CAPTURE_ID` from the saved claim for a new owner invite. The email must match the stored contact. The portal uses the saved workspace name and shows chosen modules during owner setup. It does not overwrite a blueprint. Phone-only claims and existing Auth accounts require manual reconciliation. A demo invite creates an isolated member workspace with three synthetic leads. Its portal access expires 24 hours after provisioning. Expiry retains the Auth record.

Provisioning refuses verified-company admission mode. Never disable an existing verification policy to provision a user. Auth creation, workspace creation and email are separate operations. If a step fails, inspect staging Auth, private.portal_plans and mail delivery before retrying. Reissue a sign-in link for an already provisioned account. Test the invite and subsequent magic links on web, PWA and Electron.

## Release gates

Keep production capture disabled. Complete Slice 3 verification against isolated Supabase, confirm mobile keyboard and native AutoFill on device, test end-to-end staging delivery, and have Nate perform the PayPal $1 test. Require preview audit and Nate’s approval before merge or deployment. Verify production capture separately after approval. Leave the email signature unchanged until all gates pass.
