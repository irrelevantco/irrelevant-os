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
