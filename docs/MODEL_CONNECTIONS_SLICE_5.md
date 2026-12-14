# Slice 5 / 5.1 — Local models, paired PC and sign-in links

The default remains local Ollama for PC drafting and the native Directive Engine on mobile. There is no new hosted worker, paid dependency, model download or cloud billing activation. This increment adds transport and editable context; it does not fine-tune weights.

## Start on Windows

1. Install the updated OS desktop release. Use **bundled app with Supabase** with the same backend/account as your phone. Hosted-window mode cannot execute local models. For another OS deployment, include `publicAppUrl` (its HTTPS origin) in the bundled connection JSON; the default is `https://irrelevant-os-personal.onrender.com`.
2. Install Ollama from <https://ollama.com/download/windows>, update the NVIDIA driver, and reopen PowerShell. In **iR Agent → Settings → Model**, download the local setup kit. Close OS during CLI setup, extract it, then run `powershell -NoProfile -ExecutionPolicy Bypass -File .\Setup-iR-Agent.ps1 -Profile balanced` and repeat with `-Profile fast`. Each invocation downloads only the selected pinned base. No cloud sign-in/key is needed.
3. Reopen OS. Choose **Test Local Ollama**. Both `irrelevant-agent:8b` and `irrelevant-agent:fast` should appear as installed. The RTX 3060 8GB default is 4096 context / 512 output tokens. Re-run setup for older 8192 profiles. Check `ollama ps` and Windows GPU telemetry on the actual PC; protocol tests do not establish real throughput or quality.
4. Click **Pair this Windows PC by link**. Scan its locally generated QR code on your phone, sign in to the same account, check the organization and tap **Approve & continue**. Keep OS open and the PC awake. The status should become **PC Worker Online (RTX 3060 8GB)** after polling.
5. In Playbook on phone or PC, queue today's drafts. The outbound HTTPS worker claims one task at a time; results appear as unverified proposals in the existing CRM. Review sources, save edits and approve the exact Gmail message separately. No video is produced and no message is sent by this worker.

Fast 4B is used only for bounded desktop route hints; failure, cold startup or an occupied GPU preserves deterministic native routes. The PC process serializes inference, unloads the other reviewed Ollama profile before loading a model, uses a two-minute keep-alive, and refuses reported partial GPU placement or an allocation over 8GB. Other applications can still occupy VRAM. It refuses to unload unrelated models. Optional headless 8192 context is explicit and still subject to placement checks; it may fail on an occupied GPU. LM Studio is an explicit alternative: unload Ollama first, configure its localhost server and choose an installed model. It is not silently selected.

## Hosted app sign-in — owner configuration

Code is ready; these Supabase Auth settings require an authorized dashboard administrator. The available database connector cannot change Auth provider settings or email templates.

- Set Site URL to `https://irrelevant-os-personal.onrender.com`. Allow `/auth/callback`, `/auth/confirm**` and the installed desktop callback `http://127.0.0.1:*/auth/callback`. Keep exact production origins; use documented Supabase wildcard rules for the local ephemeral port. For local testing, allow localhost/127.0.0.1 on port 3030.
- Enable **Google** in Supabase Auth Providers with a Google **web** OAuth client. Its Google-authorized callback is `https://<supabase-project>.supabase.co/auth/v1/callback`. This application login is separate from Gmail/Calendar consent and its Slice 1 runtime-specific redirects. Use the same verified Google email as the existing operator; Supabase's verified-email identity linking keeps the existing user identity. Do not create a second CRM account to repair a failed consent.
- Set email OTP expiry to **900 seconds**, keep single-use verification and rate limits enabled, and configure an email delivery service already available on your plan. No paid mail service is provisioned here.
- Replace the **Magic Link** email template link with the following. The request always supplies a RedirectTo URL containing a `next` query parameter. A stock PKCE confirmation URL is not sufficient for opening on a different device.

```html
<h2>Sign in to iRRELEVANT OS</h2>
<p><a href="{{ .RedirectTo }}&amp;token_hash={{ .TokenHash }}">Open sign-in link</a></p>
<p>Open on the device you want to sign in to. The next screen requires a tap.</p>
```

The confirmation GET does not consume the token; POST verifies it after a tap. It can continue in the phone/desktop browser or hand the token to the optional `irrelevant-os://auth/confirm` handler, then verify inside Electron. Google account consent opens in the system browser; its loopback completion hands the authorization code back to Electron's original PKCE session. The HTTPS web path always remains available. Password sign-in remains available.

## Model providers and link approval

Model Connections supports Ollama, localhost LM Studio, OpenAI, Anthropic, OpenRouter, custom OpenAI-compatible and Gemini's OpenAI-compatible API endpoint. ChatGPT plan connection retains its separate existing Windows broker and eligibility/status checks. A ChatGPT subscription does not become an API key. Muse is a reviewed manual brand brief (`source = muse_manual`), not a third-party account integration. The brief accompanies bounded model requests as unverified data.

On Render set server-only `MODEL_CONNECTION_ENCRYPTION_KEY` to a persistent random 32-byte base64 value and `IR_PUBLIC_APP_URL` to the public HTTPS origin. Never rotate the encryption key without a credential re-encryption plan. Desktop forwards explicit cloud verification/generation to that authenticated public server; this keeps one encryption authority across devices. Ciphertext is bound to organization, user and provider. Client state contains metadata only. Local endpoints have no API key. Custom cloud addresses resolve to pinned public IPs over TLS, without redirects.

**Verify & Save** lists models without paid generation; OpenRouter additionally verifies `/auth/key`. A custom endpoint's public models listing establishes reachability/model availability, not universal proof of key validity: its first explicitly approved generation also checks authorization. Saving a key leaves billable use disabled unless the operator checks its consent box. Selecting a role requires a verified connection and enabled usage for cloud providers. Automatic native preparation never calls these cloud providers. **Run next queued draft with selected provider** executes one explicitly approved draft; **Draft with selected mobile provider** is an explicit bounded request. No automatic retries, top-ups or fallback to a paid API occur.

A connection sign-in link starts setup only. It contains 32 random bytes; the DB stores SHA-256, organization, operator and provider, with ten-minute expiry. GET does not consume it. Signed-out visitors sign in first and resume. Approve consumes it atomically, selects its original organization and issues a short-lived signed organization binding. A subsequent workspace switch cannot redirect that connection save into another tenant. Links can be copied or emailed to the current account via the configured Supabase template. Creation/redemption are limited per operator; creation, use, discovered expiry and revocation are audited. Expiry is logged on the next owner state/inspection request, without adding a cron service.

## Worker/security contracts

- `paired_workers`: organization, user, hashed device secret, hardware, heartbeat, revocation. No raw secret in owner state, phone response, link, renderer or client props. Windows generates and retains the credential in its main process and encrypts it using Electron safeStorage after phone approval. A separate desktop-held polling challenge confirms approval. Closing before approval requires a fresh pairing attempt.
- `agent_tasks`: version 1, fixed `playbook_draft` kind, existing `agent_jobs` foreign key, tenant/idempotency key, timeout ≤180s, output ≤512, atomic lease and explicit `unknown_outcome`. No arbitrary commands, SQL, file paths or mail operations. Expired/revoked uncertain work is never automatically requeued.
- `/api/worker/claim`: outbound bearer authentication; revoked/unknown device returns 401. `/api/worker/execute` exists only in the bundled loopback server and requires a separate main-process executor credential. Chat, warm-up and worker inference share its GPU mutex. The private existing loopback listener is not an inbound router port, tunnel or SSH connection.
- Heartbeats under 60 seconds count as online; UI polls at 30 seconds. An offline PC leaves drafts queued. Revoke worker access in Model Connections; the next claim/finish rejects immediately.
- Settings → **Signed-in devices** lists only the current user's Supabase sessions and revokes one per tap. Server app requests check the session row, so a revoked app session cannot continue using OS with an unexpired JWT. Supabase's general direct-API JWT lifetime still applies to existing policies outside OS. App sessions and worker credentials are separate; revoke each where needed.
- CRM, per-message approval hashes, suppressions, append-only outreach logs, next-business-day calls and `ENABLE_LEGACY_CAMPAIGNS=false` remain enforced.

## Verification

1. Test a phone browser and installed desktop using the same operator: Google consent (after provider setup), email link opened on the other device, workspace return, session listing and one-session revocation. Reopening the same email must fail. Check the web fallback before testing the Windows protocol handler.
2. Create a provider link in organization A, open it signed out, sign in, inspect and approve. Check its A label and try reuse, expiry and revocation. Switching to B before saving must reject or return to A; it must not save an A flow into B. Enter only a test provider key and leave billing off initially.
3. Pair by QR, queue a synthetic lead, confirm exactly one worker claim and one reviewable proposal. Close the PC and verify queued/offline state; reopen, then revoke and confirm 401. Force a task timeout and confirm `unknown_outcome` with no retry. Inspect real GPU telemetry at 4096 before optionally testing 8192 headless.

Automated evidence is recorded in release notes. Local protocol/provider fixtures do not validate a real OAuth account, email delivery, RTX GPU performance, Windows protocol registration or a paid provider subscription. Those require the configured services and the actual PC.
