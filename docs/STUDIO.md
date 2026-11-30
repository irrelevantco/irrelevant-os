# Unified Studio: local production, shared workspace

## Start in the Studio tab

Open **Studio → Studio setup walkthrough** for three choices: connect your PC, check Studio, and make your first clip. The editor remains inside the same tab. Its Projects, Editor, Tools and Render queue controls are functional local tools; hosted project-label viewing does not pretend to render video.

If this page is hosted, download the desktop connection there. In the updated Windows app use **Workspace → Change connection… → Use bundled app with Supabase**, import the JSON and sign in with the same account. No old `.env.local` is required and a hosted database needs no Docker. The connection file contains only a public URL/key and operator email. It does not migrate local data, import model tokens or create another account.

The explicit connection check starts/reuses the authenticated local worker. A response proves connectivity, not that a speech model is installed or a render will succeed. Use a small authorized test project and review real job outcomes. Fresh runtime installation remains separate under Windows runtime below; there is no automatic installer/model download in the walkthrough.

The CUT 0.3.0 editing source is part of this repository under `modules/cut`. It is a module inside the authenticated OS shell, not a redirect to an unrelated app. Agency, Company and Creator workflow presets each have five primary choices. **All tools** retains the previous CRM, automation, import, audit and creator screens. Presets do not grant permissions or convert leads into employees.

## Native Studio interface (0.6)

CUT now uses native React controls in the OS shell rather than an embedded legacy page. Projects, Editor, Tools and Render queue share the same identity, theme, notifications and loading system. Upload, caption editing, clip approval, render selection and downloads call the existing authenticated engine boundary. The recovered HTML remains in the repository for compatibility and provenance; it is no longer the default editor. Existing media libraries and runtime requirements are unchanged.

The charcoal/lime shell uses Motion for the cold-load splash, navigation pill, card entrances, buttons and notifications. Reduced motion removes spatial movement and shimmer. The branding track does not report actual job completion; upload bytes and engine job stages have separate real progress indicators.

## What works

The local engine supports source upload, project library, proxy preview, editable clips, imported/editable captions, manually queued batch render with clip approval controls and downloadable exports. Quality, slow-motion, motion-blur, audio, beat-marker and supported AE header-conversion tools are preserved from CUT. These are deterministic media tools and local Whisper transcription, not a new proprietary language model. AE conversion changes a supported version header on a copy; it cannot guarantee compatibility of effects, plugins or project features in older Adobe versions.

The Node server starts a private loopback worker on demand. It supplies an ephemeral secret only on server-to-worker requests. Every proxied request independently checks the current Supabase user, organization and owner role. The worker cannot issue browser sessions. Streams support large uploads/range previews without buffering whole videos in Node memory; the limit is 4 GiB per source. One worker processes one job at a time. Switching organizations is blocked while a stream or queued/running job is active. The local library is scoped by backend URL and organization, so hosted and local accounts do not share media accidentally.

New project names and client labels sync at creation; **Sync project names** retries failed label sync and checks up to 500 local projects without rewriting unchanged rows. Only names and client labels sync to `studio_projects`; media, captions, speech models, source paths and exports stay on the PC. Existing standalone CUT libraries are not moved or deleted. Reimport authorized source files to bring them into the selected OS workspace. Automatic old-library migration is not implemented.

## Windows runtime

The bundled-app desktop starts Studio automatically when its runtime is available. It detects an existing CUT runtime under `%LOCALAPPDATA%\iRRELEVANT CUT`, excluding its media library. It also reads the optional local `os-runtime.json` written by the setup script. No runtime or speech model is downloaded automatically, and the desktop installer does not yet bundle Python/FFmpeg.

For a fresh PC:

1. Install 64-bit Python 3.12 from python.org and FFmpeg from a trusted distribution. Both `ffmpeg.exe` and `ffprobe.exe` must be on PATH. Reopen PowerShell after installation.
2. In the downloaded source folder, run this **one command** in PowerShell:

   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup-studio.ps1 -DownloadSpeechModel
   ```

   This uses the checked-in Windows wheel URLs and SHA-256 hashes. The optional switch downloads the pinned Whisper base model (approximately 142 MB). Omitting it installs the runtime without speech transcription. Execution policy is set only for that invocation.
3. Close and reopen the OS desktop app in **Use bundled app with Supabase** mode. Apply the database update, sign in and open Studio. Choose the same hosted backend/account as your phone to synchronize project labels.

The setup writes a local runtime manifest, not account credentials. Python and media dependencies run on the PC. An existing CUT runtime can be reused without running this setup. A native Windows end-to-end fresh-runtime install must still be verified before distributing a new installer.

## Source/developer use

Use a Python environment with the CUT dependencies and FFmpeg. For Linux/macOS, use the corresponding original CUT lockfile or a reviewed platform-specific environment; the Windows wheel lock is not portable. With an existing runtime, set these local-only variables:

```dotenv
IR_STUDIO_LOCAL=true
IR_STUDIO_PYTHON=/absolute/path/to/python
IR_STUDIO_MODEL=/absolute/path/to/downloaded/faster-whisper-base
# Optional executable paths if not on PATH:
# CUT_FFMPEG=/absolute/path/to/ffmpeg
# CUT_FFPROBE=/absolute/path/to/ffprobe
```

Run `npm run local:migrate`, then `npm run dev -- --hostname 127.0.0.1 --port 3030`. Do not set `IR_STUDIO_LOCAL` on the hosted service. Models are offline-only during normal operation; missing models cause an actionable failed job, not a background download. The worker receives only a small runtime environment, not Google credentials or Supabase keys.

## Phone and hosting

The existing hosted HTTPS application remains the phone entry point. PC-off CRM, company records, scheduling, setup and project-label viewing stay available. Rendering and local media playback require the PC desktop app. Opening a hosted URL in the desktop wrapper does not make its server able to reach your PC. Phone-triggered PC jobs and cloud delivery are not implemented. No new hosted service or paid plan is required by this increment.

## Company workflow

Owner-only employee work records, active/inactive status and employee codes are separate from businesses/leads. Owner-only shift records enforce tenant-matched employees, positive durations up to 24 hours, and concurrency-safe overlap checks. Times are entered in Eastern Time; ambiguous/nonexistent daylight-saving wall times are rejected. Cancelled shifts do not block a replacement. Employee listing currently shows at most 200 people and the latest 100 shifts. Schedule export is capped explicitly at 9,999 records and prefixes spreadsheet formula text.

Payroll configuration records the existing-provider/accountant choice and planned cadence. Exports contain **planned** shifts in UTC, not worked time, wages or payable hours. Tax filing, payroll calculations, direct deposits, employee logins, ADP/Kronos connectors, regulatory payroll compliance and a benefits system are future work. No tax IDs, bank credentials or health information are collected here.
