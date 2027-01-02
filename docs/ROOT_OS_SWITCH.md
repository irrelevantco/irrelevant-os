# Website and OS cutover plan

PR #7 only. No production approval. The current server rejects production Neon traffic by design. A DNS change alone will not enable production login.

## Preview and build

- The isolated PR root redirects to the same-origin website under `/spotlight/index.html`. Its Sign in and capture destinations remain on PR #7. Authentication uses only the approved PR origin.
- The Render static site definition is `website/render.yaml`. Build from `website` with `node build.mjs`, publish `dist`, keep automatic deploys off. The future website origin is `https://irrelevantco.online`. Building with the intended OS origin as `PORTAL_ORIGIN` produces [Sign in](https://os.irrelevantco.online/portal) and the corresponding capture endpoint.
- Keep the repository package, scheduling request, capture and profile logic. The supplied HTML export lacks capture. Local artwork and video are under `website/assets/os`. The Latin fonts in `website/assets/fonts` are Fontsource Archivo variable 5.3.1 and IBM Plex Mono 5.3.2 with OFL licenses. No Framer service is required.

## Gates before any switch

1. Nate checks the new rail and Trash controls on preview. He submits a genuine Spotlight request when ready. Verify the record, notification receipt and matching-email profile transfer without disclosing request data. Scheduling remains a request.
2. Prepare a separately approved production runtime. Review `src/lib/neon/{preview,readiness,database,callback}.ts`, portal sign-in and return handlers, invitation links, website capture CORS, `src/proxy.ts` and standalone staging. Retain fail-closed preview isolation. Provision production schema and secrets separately. Confirm data continuity, backups, owner mapping and rollback. Never target PR #7 as the public OS service.
3. Only after Dennis audit and Nate’s explicit approval of the exact merge, deploy, origin and DNS plan, configure the OS service with the exact OS HTTPS origin for APP_URL, email links, auth trust and /portal/return callback. Use the exact root website HTTPS origin for WEBSITE_ORIGIN and the OS HTTPS origin for PORTAL_ORIGIN on the static build. No wildcard or www auth trust. Verify the capture preflight and the email sender configuration.
4. Record existing DNS and rollback targets. In Render add irrelevantco.online to the static site with www redirecting to the apex. Add os.irrelevantco.online to the approved OS web service. Copy the actual Render-assigned hostnames into the change sheet before approval. Service names alone cannot establish those targets.

| Porkbun host | Type | Target after approval |
| --- | --- | --- |
| root (blank) | ALIAS | Static site's assigned onrender.com hostname |
| www | CNAME | Same static hostname |
| os | CNAME | OS web service's assigned onrender.com hostname |

Only replace conflicting web records at those names, including conflicting AAAA records. Preserve mail.irrelevantco.online, all receiving and sending MX, DKIM, SPF, DMARC and verification records. Do not alter mail routing. Verify Render certificates, HTTPS, www redirect, exact sign-in destination, session retention, workspace authorization, capture, notification and profile handoff. Roll back web records to their recorded targets on failure.

## Production settings checklist for the change review

These are future targets. The current PR requires a separate production implementation and review before this configuration can be used.

| Location | Names | Required configuration |
| --- | --- | --- |
| Static website build | `PORTAL_ORIGIN` | Exact OS HTTPS origin, no trailing slash. Sign in goes to `https://os.irrelevantco.online/portal`. No server secrets on the static site. |
| OS web application | `APP_URL`, `WEBSITE_ORIGIN`, `WEBSITE_STAGE` | OS origin, canonical website origin, and a separately implemented production stage. Current PR accepts preview only. |
| OS runtime | `NEON_DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` | Production pooled endpoint, production managed auth and separate host-only session signing secret. |
| Production migration runner | `NEON_DIRECT_DATABASE_URL` | Direct connection only. Validate target, back up, migrate, repeat and compare checksums before enabling traffic. |
| Website intake on OS | `WEBSITE_RATE_SECRET`, `WEBSITE_NOTIFY_TO`, `WEBSITE_MAIL_FROM`, `RESEND_API_KEY` | Separate production rate secret, intended recipient, verified sender and restricted sending key. |
| Operator provisioning job | `PORTAL_INVITE_EMAIL`, `PORTAL_COMPANY`, `PORTAL_PLAN`, `PORTAL_CAPTURE_ID` | Supply privately for one approved invite. Capture ID is optional for founder setup and required for profile transfer. No test recipient in production. |

1. After approval, point the production auth allowlist at `https://os.irrelevantco.online` only. Use `https://os.irrelevantco.online/portal/return` for the callback. Review `src/lib/neon/auth.ts`, `scripts/provision-portal.ts` and the other preview-only checks above. Keep invitations bound to verified matching emails. Keep the preview origin separate.
2. Allow capture requests from `https://irrelevantco.online` only at `https://os.irrelevantco.online/api/website/capture`. Redirect www to the apex. Verify OPTIONS, a genuine saved request, notification acknowledgement and actual receipt. Never rely on the preflight as proof of a saved request.
3. The existing founder account can submit a request. It cannot be invited again for profile transfer. The current transfer path needs a new, approved matching-email client with a saved demo profile. Verify the profile after redemption without replacing an existing workspace.
4. Stop if the approved OS service or static hostname has not been allocated. Never guess a CNAME from the name in the blueprint. Keep public mail records unchanged.
