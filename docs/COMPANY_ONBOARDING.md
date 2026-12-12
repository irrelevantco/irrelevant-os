# Company-specific OS setup

One application and database contract, with an owner-private configuration per company. This increment does not create a separate executable for each customer or enable a native payroll processor.

## Owner experience

New private/operator workspaces open the guided setup after naming the organization. Existing owners can open Workspace or the persistent Customize this workspace link. The setup chain shows authenticated sign-in, connection, business type, daily-work options, company profile and Start. Selecting a template never deletes or converts existing CRM records.

Starting types: agency, local service business, manufacturing, staffing and creator. Local services include cleaning/property care, HVAC/plumbing/roofing/electrical, landscaping, food businesses/cafés/bakeries, and salon/beauty businesses. Owners choose growth, production, recruitment, team and content needs. Team size is setup information, not purchased seats or employee authorization.

Navigation supports visibility, stars/pins, ordering, labels and section names. Overview, Workspace and Settings remain recoverable. Stable tool IDs and server permissions do not change with labels. Settings are organization-scoped and owner-private under the current owner/member model; employee self-service and fine-grained managerial roles remain separate work.

Manufacturing production orders, staffing applicants and staffing clients, and local service jobs have separate tables/forms and paginated lists. Employees and conflict-checked planned shifts retain their existing contracts. Dates/quantities are plans; applicant statuses are manual records of the team's decisions. Payroll preparation remains provider/cadence setup and schedule export, not pay calculations, tax filing, direct deposit or attendance verification.

## Website-gated company admission

This is an optional deployment mode. It is **off by default**, preserving existing private operator access during upgrade. Applying migrations alone does not open public registration or assign platform operators.

An assigned operator uses `/operator` to approve a company domain and an exact account email. The account confirms its email, signs in and sees only its approved websites. Before a company workspace is created, it must prove control with either:

- A DNS TXT record at `_irrelevant-os.COMPANY_DOMAIN` whose value is the displayed `irrelevant-os=CHALLENGE`.
- The displayed `irrelevant-os-verification` meta tag in the published public homepage head. Framer can publish this through its custom head code; this depends on the site's plan and publishing permissions. DNS is the alternative.

Approval is the operator's attestation that this website is eligible (for example, a site built by iRRELEVANT). The system does not infer who originally built a website. Website control is not company incorporation or personal identity verification.

Challenges expire after 24 hours and bind to the confirmed account. A bounded server DNS/public-HTML check creates a five-minute HMAC attestation. The database validates its secret signature, account, site, challenge and expiry before atomically creating one organization plus memberships. Retry returns the same admitted workspace. A typed-workspace or direct create-organization call cannot bypass admission once enabled.

Database membership helpers, including the optimized pipeline-read helper, enforce the site's active license. Suspending a site denies its customer access; assigned operators retain access only through actual support memberships. The admission registry, verifier key and event history are private, inaccessible to anonymous/customers. Operator status cannot be chosen during onboarding or granted by a website.

The operator entry is a separate link on Sign in. It authenticates the same account and checks a database-assigned platform operator, rather than accepting a different password or a client-side admin toggle. Verified company activation adds assigned operators as owners for support. Later operator assignments do not silently backfill memberships to existing workspaces.

## Deployment configuration

1. Apply all additive `20261212*` migrations to the intended OS backend, after local checks. Do not reset a database.
2. Keep the current trusted operator email allowlist during rollout. Every assigned operator must have a confirmed Auth account in this backend.
3. Run `node scripts/prepare-company-admissions.mjs operator@example.com` (comma-separated confirmed operator emails if needed). It writes ignored mode-0600 `work/company-admissions/bootstrap.sql` and `runtime.env`. It does not deploy, grant roles, print keys or overwrite previous setup.
4. Configure the hosted Node app with both runtime variables from that file. The verification key must never be `NEXT_PUBLIC_*`, bundled in an installer, committed or supplied to a customer.
5. Apply the generated bootstrap SQL through trusted database administration. It assigns only the specified confirmed accounts and enables admissions with the matching private key. Include every existing trusted operator that must retain access to unlicensed legacy workspaces; database admission enforcement deliberately denies unlicensed non-operators when enabled.
6. Sign in through Operator portal, approve a domain/account pair, then test company admission with a dedicated real test domain/account. No live domains or users are approved automatically by migration or tests.

The UI signup switch `IR_COMPANY_ADMISSIONS=true` and the database configuration must agree. New customers can create an Auth account only when registration is enabled; only a verified eligible site creates their organization. Login checks the database admission state, so an admitted customer can use the desktop without bundling the server proof key. Website proof itself must run on the configured hosted verifier. DNS publication can take time; no automatic retries or paid DNS changes occur.

## Branding, motion and assets

Website profile import is an explicit owner request through the existing bounded, DNS-pinned public reader, with robots checks. Only page metadata, theme-color and selected social links are suggested; no scripts run, remote images load, or social sessions connect. Imported branding remains editable and attributed to its source/time. A company accent badge uses contrasting text; core charcoal/lime OS colors remain intact.

Setup panels slide 20px in the direction of forward/back navigation over 220ms. Route entrances use an 18px directional slide, using browser navigation indices where available. Older browsers fall back to reverse on history traversal. Transforms are removed on completion/cancellation so fixed dialogs remain viewport-relative. Reduced motion swaps instantly. The logo/grid processing overlay appears only during real save/website requests; there is no fabricated percentage or timed interstitial.

See ASSET_INTEGRATION.md for CUT/Ronin reference import and font licensing boundaries.

## Verification

`npm run test:company` runs serially against explicitly enabled loopback fixtures. It temporarily enables the global admission policy and restores it in finally; never run it concurrently with other database/browser tests. CI runs it before browser checks. Browser tests cover desktop/mobile setup, record persistence, private reference import and operator/company entry separation. These fixtures never contact production DNS or fabricate an actual website-control check.
