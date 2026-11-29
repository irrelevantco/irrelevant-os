# Studio validation and release gate

The unified module is a source development change. It has not yet been deployed to hosted Supabase/Render or published as a Windows installer. Existing hosted accounts and the previous desktop release remain unchanged until an explicitly approved release.

Validated locally using synthetic accounts and generated media:

- Full existing unit suite, including editing-action validation, local-only routing, guided navigation and Eastern/DST schedule conversion.
- New owner/member/foreign/anonymous database checks, case-insensitive employee codes, immutable organization ownership, composite tenant foreign keys, cancellation, inactive employees and concurrent shift overlap.
- Additive migration repair preserves existing businesses, leads, notes, unverified hypotheses, reviews and drafts byte-for-byte in an isolated old-schema database.
- Real worker HTTP checks deny unauthenticated session/static access and cookie substitution, enforce write intent/origin and expose no worker token/cookie.
- Browser flow creates an employee and shift, rejects a conflict, cancels a shift and exports planned time.
- Browser-to-proxy-to-worker flow creates a real project, analyzes generated footage with the offline speech model, imports captions, renders an MP4, downloads bytes and range previews, and runs the Audio Studio tool. No private customer footage was used.

The source checkout test environment uses the previously installed Linux CUT Python runtime and local model. Fresh Windows runtime installation and native packaged video processing require a Windows validation run. Do not describe this as a fully bundled or signed new Windows release. Standard app type/lint/build/browser checks and the local migration tests are recorded in the implementation report.
