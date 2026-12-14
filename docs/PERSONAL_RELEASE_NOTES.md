# 0.8.4 — Reply-to-Booked

Agency owners can check replies manually, connect unmatched messages to existing leads, record phone responses, propose available visit times and track agreed bookings. Each email needs individual approval. The new Google permissions require separate consent. See the [setup and verification guide](REPLY_TO_BOOKED.md). The Windows personal preview remains unsigned.

---

# 0.8.3 — Model Connections, paired PC drafts and cross-device sign-in links

RTX 3060 8GB profiles now default to 4096 context, 512 output tokens and one loaded Ollama model at a time. Fast 4B route hints fall back to native guidance; Qwen3 8B prepares queued PC drafts. Local health shows installed/loaded models and reported VRAM. Optional 8192 headless context still requires actual GPU validation.

Model Connections adds localhost LM Studio, explicit encrypted BYOK providers, role assignments and a manual Muse brief. Cloud use stays off unless the operator verifies a key and explicitly enables and requests usage. No hosted model weights, paid infrastructure or legacy drip campaigns were enabled.

Phone requests can queue bounded existing Playbook jobs for an outbound-only paired Windows PC. Pair by private link/QR, then approve on phone. The phone/renderer never gets a device secret. Revoked workers immediately receive 401; uncertain/expired work is not retried. Results remain unverified proposals requiring the existing exact Gmail approval.

Login adds Google app consent and email magic links, safe cross-device confirmation, optional Windows app handoff, signed-in device listing/revocation and ten-minute, single-use organization-bound provider setup links. Google Auth and the token-hash email template require Supabase dashboard configuration before real consent/email delivery can be validated. Password sign-in stays available.

Apply the three additive `2026121401...` migrations after Slice 4; existing CRM remains intact. See [setup and validation](MODEL_CONNECTIONS_SLICE_5.md). No real email, external account consent or GPU inference was run by release tests.

Local checks passed across 335 unit tests, 36 model, link and worker checks, nine upgrade checks, 38 outreach checks, 30 Playbook checks and 18 directive checks. Desktop and mobile browser tests used synthetic sign-in tokens. Windows pairing, protocol activation and GPU placement still need testing on the PC.

---

# 0.8.2 — Native directives and four workflow branches

Workflows now starts with Leads, Drafts, Content and Growth, with Company & System Services below. Memory & Directives stores editable organization guidance, areas, industries, three audit checks and a daily maximum of 25. Existing private chat notes remain separate and unchanged.

The bottom-center iR Agent dock fades from 45% idle opacity to full opacity on hover, keyboard focus or tap. Native guide returns fixed tool routes, bounded lead suggestions, practical checklists and read-only import/migration plans without a model. The separate chat composer retains configured-provider behavior; opening the native guide never invokes a model.

Automatic campaign preparation means native review templates only, between 8–9 AM New York time while a signed-in workspace is open and preparation is resumed. Manual mode prepares only on click. This is not a server cron or background email campaign. Every Gmail message still needs exact per-card human approval. The organization allowance is capped at 25 dispatch starts per New York day, including uncertain attempts.

Native templates never claim a website was inspected, never mark observations verified, and do not create videos. Replace checklist prompts with real sourced observations before verification. Valid recorded website/contact data is a prioritization aid, not proof of current activity or business quality.

Apply `20261213234037_native_directive_engine.sql` after Slices 1–3. This adds one organization Memory Asset and guarded functions, retaining the same CRM and existing jobs/reviews/drafts. No paid dependency, model download, billing change, message, invitation or media production is activated by installation.

---

# 0.8.1 — Verified Gmail and daily Playbook

Google Connections now shows the verified sender, current web/desktop runtime and token health, with an explicit Verify Connection action. Desktop loopback consent stays separate from the hosted web callback. Existing Google credentials remain encrypted and need explicit verification.

Each Gmail message requires human approval of its exact saved recipient, subject, body and sender. Saved edits invalidate old approval; suppressed recipients are blocked. Uncertain sends are recorded for manual review and never automatically retried. Confirmed sends set the next Monday–Friday call follow-up in New York time. Legacy campaigns remain disabled.

Growth → Playbook contains Morning 25 Drafts and Follow-Up Calls. Review/edit three audit points and a free 15-minute Spotlight pitch, save, verify sources, then approve/send one message. Call cards include large phone links, reversible daily check-offs and explicit call outcomes. No Spotlight video is created before agreement.

Local preparation requires the bundled Windows runtime, an installed selected Ollama model, and the app open on the PC. The hosted phone app reviews saved results and call tasks; it does not reach PC localhost. The batch button queues up to 25 eligible uncontacted businesses with websites; it does not send mail or schedule unattended morning work.

Apply the four additive Slice 1–3 migrations to your existing backend before using the updated app. Do not reset or reimport the CRM. Google consent, real-model GPU performance and a controlled live-email test still require operator validation. Existing hosting costs and API billing settings are unchanged.

---

# 0.7.5 — Guided paths and readable glass

Open **Workflows** in the sidebar. Choose Grow, Create content, Company, Business review or Workspace setup. Each branch has three to five existing steps; the task path provides Previous, Next and a way back. Navigation does not save or approve work. Save or confirm in the tool before continuing.

Research, draft and meeting preparation now retain the selected business. Meeting focus is checked against the current organization; it cannot bring another workspace's lead into the form. Studio uses Projects/Editor/Tools/Render queue URLs with working Back/Forward navigation and retained tool settings. Production tools are grouped into Video, Audio, Timing and Conversion.

Settings now has five expandable categories and a direct link to the existing Agent settings dialog. The shell has rounded glass surfaces, thin highlights and pill actions with solid, readable fallbacks. Existing reduced motion and focus behavior remain.

**Company websites:** Windows → Change connection selects the OS server/backend. Enter the hosted OS address, not a Framer/company website. The updated app checks compatibility first and offers the official address. A free host may need time to wake. A self-hosted older OS build must be updated before the new desktop can recognize it. Company switching happens inside OS.

Client website login and shared client records require a separately implemented portal. This release supplies an architecture document and a Framer handoff prompt; it does not create client access, change DNS, modify a Framer site or expose your private dashboard.

No database migration, new credentials, paid hosting, email, campaign activation or billing change is needed. Existing records and connections are retained. This remains an unsigned personal preview.

---

# 0.7.4 — A clearer workspace

Overview now puts your live metrics and **Next up** first. Expand **Workspace insights & inventory** for detailed counts. Automation and Workspace tools expand from the sidebar and open automatically when their section is active.

**Ask iR Agent** opens the quick composer when needed; Escape or Close keeps your unsent text. On the Agent page, use the single main input as before.

Outreach is organized into Evidence, Write draft and Delivery. Pick an optional template, use the saved business name, copy into the editor, then save. Expand **Delivery review** to inspect sending requirements; **Log contact & history** and **Three-point review** keep supporting information close. All original evidence and exact-email approval requirements remain.

Phone metrics are more compact. Route changes use a quiet 120 ms fade with no travel, reduced motion swaps immediately, and startup identity hands off sooner. Existing records, connections and workflows are retained. This update needs no database migration and activates no email, campaign, paid API or billing action.

The Windows app can install this version through its existing update check. The hosted phone application receives the same interface. This remains an unsigned personal preview.

---

# Spotlight first / 0.7.3 — Slice 4

Open **Grow** from the sidebar for Research → Outreach drafts → Calls & meetings → Studio → Audits/Offer. Step counts use existing CRM statuses; Studio shows synced project labels rather than claiming filming or delivery progress. Existing stages and data are preserved. The Overview Spotlight queue shows actual CRM counts, Qualified leads first and the next follow-up. Command center metrics remain unchanged.

The sidebar now has one grouped list. Company mode retains People and Schedule. The Company page keeps payroll reference/export actions beside their forms. No second top-level tab bar is added; Studio’s production controls remain unchanged.

In a lead’s **Outreach draft**, choose **Use a template**. Invitations require explicitly selecting an existing verified, sourced observation. Complete the other placeholders, copy into the email or call textbox, edit and save separately. Copying does not save, approve or send. Missing identity remains visible placeholders and the saved sender configuration is still required. The template subject is a reference; this patch does not change the existing delivery subject. The call script supports 60–6,000 characters; the email maximum remains 12,000.

All seven supplied templates are preserved, including the $500 setup / $250 filming add-on scope correction and full Founding Member conversion paragraph. Pitch/offer references live in Grow. Member access is not OS access. This is copy only: no membership, trial-expiry, subscription or billing system is implemented.

No migration or database reset is needed. This update does not send communications, connect Google, activate a campaign, change model providers, train weights or change hosting plans. Later slices remain separate. See [Slice 4 implementation and count definitions](https://github.com/irrelevantco/irrelevant-os/blob/main/docs/SPOTLIGHT_SLICE_4.md).

---

# Local business assistant / 0.7.2

**Windows:** iR Agent → Settings → Model → Local Ollama → **Download local iR Agent setup**. Extract the ZIP, open PowerShell in its folder and run:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Setup-iR-Agent.ps1
```

Install/update Ollama first. Setup explicitly downloads the pinned Qwen3 8B base (about 5.2 GB), creates **irrelevant-agent:8b**, warms it and runs a short non-private connectivity test. The smaller **irrelevant-agent:fast** uses a 4B Instruct base (about 2.5 GB); select it with `-Profile fast`. The installer contains configuration, not model weights. No cloud sign-in, API key or model subscription is needed.

Check installed models in Agent settings, select the profile, **Warm selected model**, save, and start a new conversation. The local route disables thinking, limits output to 512 tokens per step and allows 75 seconds within the existing concurrency lease. Run `ollama ps` during a response to verify GPU placement. RTX 3070 / i7 / 32 GB is the target, not a measured speed guarantee. Use Fast or close GPU-heavy programs if Balanced spills onto CPU.

**Learning:** save the reviewed Company direction and Operating principles starters in Memory. Local turns receive company guidance, selected owner notes and scoped live CRM context. This is retrieval, not weight training. The kit includes an example template, five synthetic evaluation cases and a Python tool that validates corrected, explicitly authorized examples into separate train/holdout files. It never uploads data or fine-tunes weights. Review outputs and permissions before building a dataset. [Full setup and training boundaries](https://github.com/irrelevantco/irrelevant-os/blob/main/docs/LOCAL_AGENT.md).

**Phone:** the hosted app can download the kit and use the workspace guide. It cannot run your PC's Ollama model with the PC off. No new migration, hosting-plan change, email, campaign, paid API call or billing change is activated. Existing evidence, approval and suppression checks remain. This remains an unsigned personal preview.

---

# Guided setup and company memory / 0.7.1

**Model selection:** choosing a provider now opens its setup instead of leaving an unexplained disabled option. The hosted Windows window cannot use PC credentials. From its Settings or Studio walkthrough, **Download my desktop connection**. In the updated Windows app choose **Workspace → Change connection… → Use bundled app with Supabase**, import the JSON, then sign in with the same account. It reuses that backend and its leads. Hosted Supabase needs no Docker; local databases still need their existing containers. No passwords, sessions or model tokens are exported.

In **iR Agent → Settings → Model → ChatGPT plan**, complete browser consent and the usage notice. The account's model catalog now loads automatically, including when settings are reopened. Pick an available model and save. OpenAI eligibility and plan limits still apply. Separate API billing stays off; this is a personal PC connection, not a hosted/iPhone model grant.

**Studio:** use the three-step walkthrough in the Studio tab, then its integrated Projects / Editor / Tools / Render queue. An explicit connection check starts/reuses the local worker. Fresh Python/FFmpeg/Whisper setup remains separate; a connected worker does not prove a speech model or successful render. Source media and exports stay on the PC. Hosted viewing syncs project labels only.

**Memory:** choose Company direction, Operating principles or Future ecosystem, click **Use selected starter**, review/edit and save each note separately. The latest “Company direction:” note is included on model turns alongside up to three relevant notes. Notes remain private, unverified and editable; no model weights are trained and no permission to send or spend is granted. Existing notes are preserved. See docs/AGENT_MEMORY.md.

One login supports Business and Creator workspaces simultaneously. Add another workspace in Settings and use the existing switcher. ECOSYSTEM.md documents future CUT/+ integration contracts while keeping unfinished products staged. No new database migration, hosting-plan change, campaign, communication or payment is part of this patch. This remains an unsigned personal preview.

---

# iR Agent and ChatGPT plan / 0.7.0

One persistent composer now opens private conversational iR Agent with saved threads, actual CRM context, streamed responses, explicit memory and reviewable workflow proposals. Command center and live KPIs lead Overview. Existing discovery, research, imports, outreach, campaigns and meeting controls remain under **Existing workflows and approvals**. Tool proposals do not execute automatically; sending approvals and suppression rules stay intact.

**Windows ChatGPT plan:** use **bundled app with Supabase**, then **iR Agent → settings → Model → ChatGPT plan → Continue with ChatGPT**. Complete OpenAI's browser authorization, dismiss the first-use notice, load your available models and save. Eligibility and your existing ChatGPT plan limits apply; successful sign-in alone does not confirm model access. Separate OpenAI API-key billing is disabled in the Windows launcher. Credentials are OS-encrypted and scoped to this backend, organization, operator and Windows installation. No ChatGPT/Codex credential files or conversations are imported. [Connection and usage instructions](https://github.com/irrelevantco/irrelevant-os/blob/main/docs/CHATGPT_PLAN.md).

**Database update required:** an existing local Docker connection needs **Workspace → Update local database…** after installing. It applies the two additive chat migrations, preserving accounts, leads, reviews, notes and media. Hosted Supabase is updated separately as part of this release; do not use local repair against it. An app update does not transfer data or credentials between local and hosted workspaces.

**Phone:** the hosted HTTPS app gets the new UI and workspace guide. This personal Windows ChatGPT connection does not transfer to Render/iPhone or run with your PC off. Local Studio rendering still uses the existing PC Python/FFmpeg runtime; no cloud render worker or hosting-plan change is included.

Focus borders are immediate with a restrained glow. Optional letter pop, switches, checkboxes, tooltips, menus, dialogs, drawers, real-number updates and pausable notifications respect reduced motion. Routine card/button scaling and cold-shell choreography are removed. The motion audit/specification is in **docs/MOTION_LANGUAGE.md**.

This remains an unsigned personal preview. No campaign, email, invitation, paid API or live charge is activated by this release. Finish ChatGPT consent on your own Windows PC after updating.

---

# Native Studio / 0.6.0

CUT now uses native OS controls instead of an embedded legacy interface. Create projects, upload footage, edit captions and clips, approve render selections, run the six media tools and download real exports from Projects, Editor, Tools and Render queue.

The shared workspace uses matte charcoal, electric lime, a 240-pixel sidebar, a cold-load branded splash, route/card entrances, reserved loading skeletons and operation notifications. Reduced motion removes spatial movement and shimmer. Navigation preserves forms and does not replay the splash.

Processing still runs on your PC with the existing local Python/FFmpeg runtime. The phone application shows CRM, company operations and synced project labels; it does not render footage with the PC off. No database migration, new provider, hosting charge, email or billing change is required by this update. Existing media, leads and accounts are preserved. See [STUDIO.md](STUDIO.md) for runtime setup.

---

# Unified Studio / 0.5.0

CUT production now lives inside iRRELEVANT OS: source projects, clip editing, captions, local renders, audio and editing tools. The application has five main navigation choices and guided Agency/Company/Creator presets; **All tools** keeps the existing CRM and acquisition features available.

Company mode adds separate owner-only employee work records, Eastern-Time planned shifts with conflict checks, cancellation and schedule exports. Payroll covers provider setup and planned-time preparation; tax calculation, filing and direct deposit are future work.

**Windows:** choose the bundled app connection to use your PC for processing. The app can reuse the existing CUT runtime; Python/FFmpeg are not bundled in this installer. Fresh runtime setup is documented in [STUDIO.md](https://github.com/irrelevantco/irrelevant-os/blob/main/docs/STUDIO.md). Existing standalone CUT libraries are retained separately. Project names/client labels sync to the chosen workspace; source media and exports stay on the PC.

**Phone:** use the hosted HTTPS app for CRM, company operations and synced project labels with your PC off. Editing/rendering runs locally on the PC; phone-triggered rendering is not enabled. Hosting costs and the approved sending/billing safeguards are unchanged.

**Database:** hosted migration is handled separately during this approved release. Local Docker connections need **Workspace → Update local database…** after updating. The additive migration preserves leads, notes, reviews and integrations. App updates do not move local data or accounts to a hosted database.

This remains an unsigned personal preview. No email, calendar invitation or billing change is part of this release.

---

Previous Creator foundation update:

This increment adds **Business / Creator / Agency workspace experiences** under the existing login. Choose the experience when creating a workspace, or change it in Settings as its owner. Existing organizations default to Business. Experiences preserve data and owner/member permissions; Agency does not grant platform administration or new billing authority.

Creator owners can save a **private creator profile** with professional identity, self-reported credits/services, authorized links, availability, proposed rates, personal goals and an editable milestone/progress note. Export the saved profile as JSON without a paid subscription, including after changing back to Business or Agency. Type changes preserve the profile; choose Creator again to edit. Profiles and income goals stay owner-only. No public storefront, marketplace, matching, verified credential or paid plan is enabled.

**After a subsequently approved release:** local Windows connections need the additive database update through **Workspace → Update local database…**, with existing Docker containers running. Hosted migration is separate. App updates do not copy local data to hosted accounts. No new API keys or paid service are needed.

---

Previous business-foundation update:

This update adds the **iRRELEVANT CO. Command center**, **Business audits** and **Market demand** to the existing CRM. Open a lead to create a five-category audit covering Revenue, Expenses, Workforce, Operations, and Ownership and Infrastructure. Save sourced findings or owner-interview evidence, transparent economic assumptions, proposed service pricing and prioritized recommendations. A complete verified assessment can produce an operator health score; partial coverage stays unscored.

Client report export requires explicit approval of the saved revision. Use **Print / Save as PDF** on the approved report. Private interview notes and unverified observations are excluded from the rendered client report. Editing clears approval. The existing three-point Growth Review and email sending approvals remain separate.

Record business-reported problems, spending/willingness, requested features and outcomes from the lead or audit. Market demand counts only records authorized for this organization's internal anonymous summary; repeated reports and distinct businesses are shown separately. These sensitive records currently require workspace-owner access.

**Local Windows connections:** after updating and with your existing Docker containers running, choose **Workspace → Update local database…**, then reload. The additive migration preserves existing accounts, leads, notes and integrations. Hosted databases require the same migration separately. App updates do not move data between your local and hosted accounts.

The expanded six-module business vision, current limits and phased backlog are documented in the repository. This personal preview does not add payroll, client-role onboarding, automatic billing or a combined CUT application. No new paid provider or model credential is needed.

---

Previous sidebar update:

This update aligns the workspace shell with iRRELEVANT CUT: a fixed vertical sidebar from 768 pixels upward, grouped Workspace / Growth / Automation / Workspace tools navigation, sidebar business search, a compact section header and stronger sans-serif headings. Half-screen Windows windows keep the sidebar instead of the former horizontally scrolling tab bar.

On phones, open the menu beside the current section to access the same vertical navigation. The drawer supports Escape, backdrop dismissal, keyboard focus, closing after navigation and safe resizing back to desktop. Opening and closing it preserves the current form. Long navigation lists scroll within the sidebar while workspace identity remains visible.

Use **Workspace → Check for app updates…** in Windows, then download and install after saving edits. Reload the hosted app for the web update. No database migration is required. This update aligns the visual style; the CUT and OS applications remain separate products.

---

Previous startup and motion update:

This update adds the neon iR startup splash to the web app and refreshes the Windows startup screen to match. The web splash releases after client hydration; the desktop progress bar follows actual connection, server and workspace startup stages. No artificial percentage or minimum waiting time is added.

Workspace tabs show a pending indicator while the router is working, followed by a gentle page entrance. Buttons have subtle press feedback. Reduced-motion preferences disable movement, and startup artwork never captures clicks or focus. Navigation does not remount the shared workspace or replay the full-screen splash. Server-rendered sign-in remains usable with JavaScript disabled.

The hosted app receives this update by reloading. Windows users can choose **Workspace → Check for app updates…**, download, then install and restart after saving changes. This UI-only update requires no database migration and does not change campaigns, billing or authorization.

Free Render hosting can show its own wake screen before the app responds; the application splash cannot replace that hosting screen. Phone access remains the hosted HTTPS web app, including Safari's Add to Home Screen option.

---

Previous import and pipeline fixes:

Large CSV previews no longer exceed hosted database time limits. The 2,000-row / 1 MiB file limit remains; existing lead totals do not cap a new batch. Duplicate detection, commit-time identity checks, source provenance, unverified hypotheses and owner permissions remain enforced.

Pipeline reads and searches also avoid repeated membership checks on large workspaces while retaining tenant authorization and Trash filtering.

Preview counts now include rows beyond the first 1,000, with 100-row review pages. Import applies to all valid new rows across the batch. Timeout, owner-access and missing-migration failures have distinct messages.

For local Windows connections, keep Docker running and choose **Workspace → Update local database…** after updating. Hosted database updates are applied separately. Neither an application update nor the business-model roadmap copies data between local and hosted workspaces, changes pricing, starts a campaign or enables payments.

---

Previous guided-assistant release details:

This personal update introduces **iR Agent**, a guided task window replacing the default Agent control screen. Choose a task rather than writing a chat prompt. The black response panel, fine neon border and tinted choice bar bring discovery, research, draft preparation, approved campaigns, replies, meetings, files, identity and pause controls together. Existing advanced queue/history controls remain available.

Built-in guidance uses coded workflow rules with no chat-model API fees. Optional research models and paid providers keep their explicit settings and budgets. Task selection does not approve email. Research verification, full-message sending review, seven-day campaign policy, suppression, quotas and uncertain-delivery checks remain intact.

Weekday automation windows are selectable within 7 a.m.–3 p.m. Eastern, with checks every 1, 5, 15, 30 or 60 minutes. The database enforces the selected window/cadence. The app must remain open and signed in for its runner; free hosting is not an always-on worker.

A branded Windows startup screen shows actual connection/server/workspace readiness stages. Page/task transitions respect reduced-motion settings. No new privileged renderer bridge is introduced.

**After updating:** Keep Docker running, choose **Workspace → Update local database…** once, then reload. The additive update preserves existing accounts, leads, notes, reviews and encrypted Google setup. Application updates do not import business lists or move a Windows database into the cloud. Import your prospect CSV separately; duplicates are skipped.

No live email, calendar invitation, billing change or paid hosting plan was initiated during development. This remains an unsigned personal preview.
