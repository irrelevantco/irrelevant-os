# Slice 1 — Google OAuth runtimes, sender identity and token health

## Scope

This change adds health metadata and explicit verification to the existing Google integration. It does not configure a Google Cloud project, complete consent for the owner, enable sending, activate the seven-day campaign policy, send a test email or create an appointment. No paid dependency or CRM/lead schema change is included.

Apply `20261213090000_google_token_health.sql` before starting the updated server. It adds metadata to the existing private credential table and extends its owner-authorized RPC. Existing tokens are retained, not guessed to be freshly verified. Metadata stays scoped to organization + authenticated operator + installation encryption-key identifier; runtime is recorded as web/desktop. Each runtime must keep a different persistent encryption key. An accidentally reused key cannot overwrite the other runtime's tagged record.

Raw access/refresh tokens remain inside the existing authenticated AES-GCM envelope. The private table has owner/user RLS and no direct browser grants. The new `status` RPC projection contains only sender email, scopes, expiry, verification timestamp and runtime; the HTTP endpoint further projects its explicit public response. Credential refresh/verification uses a ciphertext revision check so a late result cannot recreate a disconnected or newly replaced credential.

## Redirect resolution

- **Web:** `NEXT_PUBLIC_APP_URL`, then server `APP_URL`, then request origin. Optional `GOOGLE_REDIRECT_URI` must have the same origin, exact `/api/integrations/google/callback` path, no credentials/query/fragment, and HTTPS (HTTP only for loopback development). Request headers do not choose an arbitrary redirect host.
- **Electron bundled runtime:** server-injected `IRRELEVANT_DESKTOP=true` and `APP_URL` select the bound HTTP loopback origin/port. Inherited hosted `NEXT_PUBLIC_APP_URL` and `GOOGLE_REDIRECT_URI` do not override it. Electron's existing imported Desktop OAuth client remains separate from Render's Web client. Hosted mode inside an Electron window remains the web runtime.
- OAuth encrypted state stores the resolved redirect and runtime, alongside existing PKCE/state/owner/workspace/expiry values. Callback rechecks all of them and exchanges the code with the exact original redirect. An in-flight consent started before this change must be restarted.
- User-agent is used only to tell an embedded Electron window to open consent in the system browser; it does not establish runtime or permissions.

## Health endpoint and settings

`GET /api/integrations/google/status` requires the authenticated workspace owner. It returns `state`, `runtime`, `configured`, `sender_email`, `scopes`, `token_expires_at`, and `last_verified_at`, with `Cache-Control: private, no-store`. It never refreshes a token or contacts Google. Members receive 403; signed-out requests receive 401; unexpected storage/verification failures receive a safe 503.

| State | Meaning / next step |
|---|---|
| `disconnected` | No credential in this configured runtime (or OAuth is unconfigured). Connect using the matching client/runtime. |
| `missing_sender_identity` | Mailbox verification or saved sender name/email/postal address is missing or mismatched. Verify the mailbox and save the real identity in Agent control. |
| `token_expired` | Sender identity is complete, but expiry/verification is missing, elapsed or rejected, or required Gmail/Calendar grants are absent. Verify, then reconnect if needed. |
| `connected` | Verified mailbox, saved matching sender identity, unexpired token and required recorded scopes. This is not approval to send. |

Missing identity takes precedence when multiple blockers exist. Legacy ciphertext is not counted as a newly verified mailbox. The personal-preview sender restriction remains `contact.irrelevantcollective@gmail.com`; supporting arbitrary company senders also requires changes to the existing sending/identity policies and is outside this slice.

**Verify Connection** issues a same-origin owner-only POST to the same endpoint. It refreshes an expiring token if necessary, checks Google userinfo, and saves the verified email, expiry, scopes and verification time. Refresh responses may omit refresh token/scope; the existing values are retained. Google token rejection marks health expired; transient network/5xx failures retain the last metadata and display a failure. No Gmail send, mailbox read or Calendar event call occurs. Normal token refresh updates expiry but does not advance `last_verified_at` without an identity check.

Connections shows runtime, verified email, connection state and last verification in Eastern time. The existing sender-identity form remains in Agent control; no name/address is fabricated or overwritten by OAuth. Its existing exact-artifact approval/invalidation rules remain authoritative. Account Settings → Connections uses this same screen.

## Manual verification — one Web connection

1. In Google Cloud use a **Web application** OAuth client with Gmail and Calendar APIs enabled. Register `https://irrelevant-os-personal.onrender.com/api/integrations/google/callback` for this host. Set Render's private `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, persistent `OAUTH_TOKEN_ENCRYPTION_KEY` and canonical HTTPS `NEXT_PUBLIC_APP_URL`/`APP_URL`. Leave the redirect override empty or identical. Never paste secrets into chat or client code. Apply the migration and deploy the matching source.
2. Sign into the intended owner/workspace on Render. Open Connections: runtime must say **web**. Connect/renew basic Google permission in the browser, select the verified allowed mailbox and grant the requested scopes. Do not select the engine reply-reading option or enable discovery/sending/campaign controls.
3. Before sender identity is saved, the status endpoint must say `missing_sender_identity` and report the mailbox email after consent. Save the real name, matching email and business postal address in Agent control; do not invent an address. Return to Connections.
4. Click **Verify Connection**. Expect the verified mailbox, current last-verified time, future expiry and `connected`. Inspect the status JSON and Network response: no access token, refresh token, ciphertext or credential key. Reloading/GET must not advance verification time or contact Google.

## Manual verification — one Desktop connection

1. Build/install the updated Windows bundle. Select **Use bundled app with Supabase** using the same hosted CRM/account. Import a Google OAuth **Desktop app** client through Workspace → Import Google OAuth setup. Its Windows-protected encryption key must remain separate from Render's key.
2. Workspace → Open Google connection in browser. Sign into the same workspace in that system browser. Connections must say **desktop**; the consent URL's redirect must be the actual `http://127.0.0.1:PORT/api/integrations/google/callback` (not Render). The port is selected by the launcher; do not hardcode a guessed port. The browser returns to that loopback workspace.
3. Complete consent for the same allowed mailbox. Click **Verify Connection**; expect `connected` once the saved sender identity is complete. Check that desktop and web verification timestamps/credential health are independent. A successful desktop connection must not replace web credentials or change its runtime.
4. Disconnect desktop; expect desktop `disconnected` and no automatic reconnection. Web credentials should remain available independently. Existing global sending-disable semantics still apply when the last owner credential is removed. Reconnect desktop if required; restart and confirm encrypted credential persistence.

## Negative checks / acceptance

- Signed-out GET → 401; member GET → 403; other tenant/operator cannot read this credential. Cross-origin POST → 403 without a provider call.
- Missing sender name/email/postal address → `missing_sender_identity`; mismatched email must not become connected.
- A naturally expired token → `token_expired` on GET. Manual Verify may refresh it. Revoked/invalid refresh access must remain unconnected and ask for reconnection; no automatic retry or paid fallback.
- Confirm no message/event was created and the campaign remained disabled. This slice's manual verification stops at mailbox health; an actual approved send/invitation is a separate explicitly authorized test.
- Rollback: restore the prior application plus prior `google_connection` function definition if needed; retain additive columns and encrypted records. Do not reset/drop the database or rerun already-recorded migrations.

Automated tests: `npm test`, `npm run test:google-health`, existing acquisition/clock and isolated old-schema upgrade checks. All provider transports in automated tests are synthetic; passing them does not claim that either live Google client or the operator's actual consent has been configured.
