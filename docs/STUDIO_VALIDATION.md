# Studio validation and release gate

The user approved release of the unified module. Hosted schema changes and application deployment are additive; existing accounts and acquisition records are retained. The Windows publishing workflow gates publication on native startup, installed update-cycle tests and real captioned video/audio processing from the packaged CUT module. Deployment and publication success must be observed before reporting it live.

Validated locally using synthetic accounts and generated media:

- Full existing unit suite, including editing-action validation, local-only routing, guided navigation and Eastern/DST schedule conversion.
- New owner/member/foreign/anonymous database checks, case-insensitive employee codes, immutable organization ownership, composite tenant foreign keys, cancellation, inactive employees and concurrent shift overlap.
- Additive migration repair preserves existing businesses, leads, notes, unverified hypotheses, reviews and drafts byte-for-byte in an isolated old-schema database.
- Real worker HTTP checks deny unauthenticated session/static access and cookie substitution, enforce write intent/origin and expose no worker token/cookie.
- Browser flow creates an employee and shift, rejects a conflict, cancels a shift and exports planned time.
- Browser-to-proxy-to-worker flow creates a real project, analyzes generated footage with the offline speech model, imports captions, renders an MP4, downloads bytes and range previews, and runs the Audio Studio tool. No private customer footage was used.

The source checkout test environment uses the previously installed Linux CUT Python runtime and local model. Fresh checksum-pinned Python dependency installation and private worker checks passed in Windows CI. The installer release additionally verifies real FFmpeg processing from its packaged module. Python/FFmpeg are not bundled and the release is unsigned. Standard app type/lint/build/browser checks and the local migration tests are recorded in the implementation report.
