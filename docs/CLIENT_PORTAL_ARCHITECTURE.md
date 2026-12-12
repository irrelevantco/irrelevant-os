# Client website and OS portal boundary

A client portal is possible with the existing Next.js/Supabase foundation. It is **not yet an implemented client-sharing product**. This increment adds navigation guidance and a compatibility check, not customer login roles, invitations, portal records, domain routing or new data grants.

## Three different choices

- **Switch workspace inside OS:** changes the active organization after a validated membership check. One operator can manage separate companies. Creating another workspace does not invite that company's staff.
- **Windows → Change connection:** selects the OS application server or Supabase backend. The hosted mode opens the selected app's `/dashboard`. A Framer marketing domain usually has no such route, explaining its Page not found screen.
- **Client login on a company website:** a website link opens a separately implemented, branded portal. The portal authenticates the person and authorizes specific shared records. A domain or company slug is presentation, never permission.

The new public `/api/app-identity` marker reports only product name, protocol, dashboard path and version. Desktop checks this marker before opening a hosted connection, rejects HTML/redirects/unrecognized or oversized responses and retains the saved previous connection on failure. This is a compatibility check, not proof of trust, ownership or membership. Existing authenticated routes and RLS remain authoritative. A self-hosted older OS installation must be updated before the new desktop can recognize it.

## Proposed integration

```mermaid
flowchart LR
  Website[Client's Framer website] -->|Client login: HTTPS handoff| Portal[Next.js client portal]
  Portal --> Auth[Supabase Auth]
  Auth --> Membership[Explicit client membership and sharing grants]
  Membership --> Shared[Approved shared projects / reports / tasks]
  Operator[iRRELEVANT OS operator workspace] -->|Explicit sharing action| Shared
```

Keep the public Framer website on its current domain. Initially link to a deployed client-portal URL once it exists. A branded `portal.client-domain` can be considered later with verified DNS ownership, TLS and an explicit hosting decision; this update does not configure DNS or imply custom domains are free.

Use top-level navigation to avoid iframe focus, cookie, login and clickjacking complications. Do not iframe the private `/dashboard`, pass sessions in query strings, put secrets in Framer, or add permissive cross-origin access. A company workspace owned by the operator is not permission for the client to see it.

## Required work before real client access

1. Define operator/client identity relationships, invitation acceptance, recovery, revocation, ownership transfer and appropriate role capabilities. Preserve the existing production operator allowlist until this lifecycle is approved and tested.
2. Decide explicit per-client shared artifacts. Implement tenant and participant keys, composite foreign keys, RLS and server authorization for every read/write. Default is private; internal prospect, audit interview, employee and payroll information stays outside the client projection.
3. Add approved artifact snapshots, client-specific projects/tasks/revisions, signed asset access and append-only sharing history. Current Studio sync includes project labels only; PC media is not a hosted client asset service.
4. Validate cross-company access, guessed URLs, stale memberships, revoked invitations, hidden internal fields, file URLs and return links. Client feedback cannot become approval to send outreach or change billing.
5. Configure a real HTTPS portal URL only after end-to-end testing with a synthetic client organization. Then supply it to the Framer handoff. No new client endpoints, invitation emails, billing changes or site publication are part of this UI update.

[Ready-to-copy Framer prompt](FRAMER_CLIENT_PORTAL_PROMPT.md).
