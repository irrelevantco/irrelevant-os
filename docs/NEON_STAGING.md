# Neon staging handoff

## Staging target

Use the existing **irrelevant-os-staging** project and **neondb** database. The branch named **production** belongs to this isolated staging project. Check the project and branch in Neon before selecting a connection. The hostname format alone cannot confirm project identity.

- Use **NEON_DATABASE_URL** only for pooled runtime traffic, including invitations and application smoke checks.
- Reserve **NEON_DIRECT_DATABASE_URL** for the migration runner with pooling disabled. It has no pooled fallback. Use the same branch and database for both endpoints.
- Keep credentials in the isolated preview environment. Never expose them to the static site, logs, chat or source control. See [preview settings](WEBSITE_PORTAL_PREVIEW.md).
- Hosted migrations require separate approval. The migration role needs permission to create NOLOGIN roles and pgcrypto. Never grant BYPASSRLS to the application role.

## Authentication decision

Use [Neon Managed Better Auth](https://neon.com/docs/auth/guides/plugins/magic-link) on the staging branch. Its magic links verify mailbox control. Branch-specific sessions avoid a shared Supabase identity store. The app still needs an explicit identity bridge because a pooled SQL connection has no automatic Supabase JWT context. Only the server may associate a verified identity with a manually approved email and a matching capture. PostgreSQL enforces membership inside a transaction with a restricted local role.

Supabase Auth already implements the existing invites, JWT claims and PostgREST access. Keeping it for staging would require a separate isolated tenant and JWT verification before every Neon transaction. Reusing a production tenant would mix identities and break isolation. Production stays unchanged.

## Sign-in roadmap

The staging portal offers invite-only magic links. Keep provider sign-in disabled. Email verification is required and registration through email and Magic Link must remain disabled. A future preview needs its exact HTTPS app origin trusted before login testing. Never trust wildcard origins or the production Render domain in staging.

After staging verification, consider Google and Microsoft business sign-in first, Apple second and GitHub later for a developer lane. [Shared Google keys](https://neon.com/docs/auth/guides/setup-oauth#development-mode) are for development only. Use our own credentials for all providers before production. Register each exact callback as `{NEON_AUTH_BASE_URL}/callback/{provider}` and trust only exact app origins. No provider setup is part of this correction.

## Future clients

Prefer one project per unrelated client for separate administrator, compute and billing boundaries. A branch is suitable for disposable demos inside a client project. Start from a clean schema branch. For a licensed workspace promote only reviewed setup data, reissue authentication and recheck membership, domains, email, plan and expiry. A branch clone can include Auth data, pending invitations and demo records. Never promote those wholesale.

[Free plan](https://neon.com/docs/introduction/plans) assumptions are 100 projects, 10 branches per project, 1 GB per project, 20 GB total account storage and 100 CU-hours per project each month. Allow for first-request latency after scale-to-zero. Budget Launch at $0.106 per CU-hour plus storage when compute or storage exceeds Free, always-on compute is needed or longer recovery history is required. Check current branch pricing and project quotas separately before adding tenants. Launch alone may not raise the project cap.
