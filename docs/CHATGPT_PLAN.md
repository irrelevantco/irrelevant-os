# ChatGPT plan in the personal Windows app

This increment adds a separate **ChatGPT plan** provider to iR Agent using OpenAI's documented plan-usage OAuth flow. It does not copy another program's credentials, use ChatGPT's private backend endpoints, or start a coding agent with shell access. Available models come from the connected account's catalog.

## Connect after installing the update

1. Open **bundled app with Supabase**, keeping your existing operator login and database. Opening the hosted address inside the wrapper does not enable the desktop credential service.
2. Apply the additive chat migrations. For local Docker choose **Workspace → Update local database…**. Hosted Supabase needs the same reviewed migration separately; the desktop repair never changes a hosted database.
3. Open **iR Agent → settings → Model**, select **ChatGPT plan · Windows connection**, then **Continue with ChatGPT**. Complete OpenAI's sign-in/consent in your system browser. Never paste passwords, tokens or Codex credential files into the app or chat.
4. Dismiss the first-use notice, **Load my ChatGPT models**, select a model and **Save agent settings**. A completed streamed response confirms model access; account sign-in alone does not prove inference access.
5. **Manage usage** opens ChatGPT Settings. **Sign out of ChatGPT** cancels active requests, attempts remote revocation and clears local tokens. It retains the account/client mapping and stable host ID for reconnecting. Unconfirmed remote revocation is reported; disconnect the app in ChatGPT Settings if needed.

Requests share your plan limits; they do not create an extra free allowance or reset limits. Any credits you permit in ChatGPT are distinct from API-key billing. The Windows launcher clears `OPENAI_API_KEY` and sets the chat API allowance to zero. There is no API-key fallback, automatic top-up or inference retry.

## If the model menu would not let you choose

The Windows window can open either the hosted web app or its bundled PC server. Only the bundled server can use Windows-encrypted ChatGPT credentials. The provider selector now allows opening setup for every option; unavailable providers show the reason and block saving instead of silently disabling the option. No billing or runtime gate is bypassed.

In the hosted app, open Settings or Studio setup and **Download my desktop connection**. In the updated Windows app choose **Workspace → Change connection… → Use bundled app with Supabase**, import the JSON and open the workspace. Sign in with the same hosted account. This reuses its database and leads; Docker is unnecessary for a hosted Supabase URL. The file contains only the public database URL/key and operator email, never passwords or model credentials. Older versions that import only `.env.local` need the updated installer first.

After ChatGPT consent and the usage notice, the available model catalog loads automatically. It can be refreshed with **Load my ChatGPT models**. An empty catalog or provider denial is shown explicitly; the app cannot grant models your account is not eligible to use. Saving requires a real selected model, and model access still needs a completed request on your PC.

Company direction and explicit notes: [AGENT_MEMORY.md](AGENT_MEMORY.md).

## Eligibility and devices

OpenAI documents this flow for eligible local/open-source clients and selected private clients; commercial/remote hosting has a separate partner process. This wiring does not claim partner approval, change repository licensing, or grant eligibility. OpenAI may decline registration, permission or inference. Separate API billing remains off. See the [overview](https://developers.openai.com/siwc/token-sharing-open-source), [quickstart](https://developers.openai.com/siwc/quickstart) and [commercial client request](https://developers.openai.com/siwc/request-client-id).

Credentials belong to this Windows installation, CRM backend, organization and operator. They are not synchronized to Render/iPhone. The hosted app can use the workspace guide; a separately approved hosted integration is a different rollout. This grant does not import ChatGPT conversations, custom GPT instructions, saved memory or Codex history. iR Agent uses its own bounded CRM context and explicit notes.

## Security and limits

Electron main starts an ephemeral loopback-only credential broker. Only the bundled Next.js server receives its random capability, through server-only environment variables. Browser routes recheck authenticated organization ownership. Scope keys combine backend URL, organization and operator; the browser receives account labels/availability only.

Sign-in uses a stable opaque host ID, fresh state/nonce/PKCE, a one-use loopback callback and the issued per-user client ID. `jose` verifies the signed ID token's issuer, audience, expiry and nonce; plan scopes are checked separately. Electron `safeStorage` encrypts atomic credential writes. Plaintext fallback and Linux `basic_text` are refused. Tokens never enter Supabase, browser storage, logs or renderer IPC. Separate registrations remain distinct even when emails match.

Refresh is serialized; sign-out prevents late renewal from restoring credentials. The proxy accepts fixed public OpenAI model/Responses endpoints and bounded allowlisted function namespaces. It enables no arbitrary URLs, shell, hosted MCP or computer-use tools. Existing evidence, draft/campaign approval, suppression and external-action gates remain unchanged.

Plan requests use `store:false`, `stream:true`, developer instructions and explicit history. Only `response.completed` is success. OpenAI's plan route currently rejects `max_output_tokens`; this provider retains the app's 45-second deadline, 12,000 response-character/2 MB transport limits, three SDK steps/tools, two concurrent model requests and 50 daily turns per owner/workspace. These application limits do not promise a particular provider token consumption. See [preview limitations](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations) and [models/inference](https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference).

## Migration and verification

`20261129165914_chatgpt_personal_plan.sql` extends chat provider constraints and the existing owner-checked capability. It adds no credential table or role grants. ChatGPT settings/turns require zero API-dollar allowances/reservations; prior CRM/chat data, RLS, leases and idempotency are retained.

`npm test` exercises real signed synthetic tokens, PKCE, identity/scope rejection, expiry, encrypted storage, owner isolation, serialized renewal and sign-out races. `npm run test:chatgpt-e2e` runs the actual UI, broker, database and AI SDK against a synthetic local OAuth/Responses fixture. Add `-- --with-chat-regression` for existing chat/sidebar cases. No real OpenAI model/account is used; the user connection remains unverified until browser authorization and a completed request on Windows.

Primary contracts: [sign-in](https://developers.openai.com/siwc/token-sharing-open-source/sign-in), [sessions](https://developers.openai.com/siwc/token-sharing-open-source/profiles-and-sessions), [UI guidelines](https://developers.openai.com/siwc/ui-ux-guidelines).
