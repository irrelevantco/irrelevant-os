# Neon staging handoff

## Account setup for Nate

1. In the Neon console create **irrelevant-os-staging** with Postgres 16 or later and AWS US East (N. Virginia, us-east-1). Use an empty project. Keep the Data API disabled so this preview owns its compatibility roles and schema.
2. In the branch picker create an isolated branch called **portal-preview** from the empty default branch. Create an empty database named **irrelevant_os_staging** on that branch. Select that database, the branch and the default project owner role under **Connect**. Turn connection pooling on.
3. In the Render portal PR preview only, open **Environment** and add **NEON_DATABASE_URL** as a secret. Paste the connection string directly from Connect. Never paste it into chat, a command, a build log, a blueprint, a shared environment group or the static website. Check the database name and pooled hostname in the console. Remove inherited production and Supabase settings from the isolated preview before starting it.
4. Enable Managed Better Auth on the same branch. Under Settings → Better Auth enable Magic Link. Add only the HTTPS portal preview origin to trusted domains. Use a controlled inbox and disable public signup for this test. Create the test user with the same email through the Auth console. Keep Magic Link new-user registration off. Do not copy users or sessions from production.
5. Configure the remaining preview-only settings in WEBSITE_PORTAL_PREVIEW.md. The database owner must be able to create NOLOGIN roles and pgcrypto. Stop if setup is denied. Never grant BYPASSRLS to an application role.

## Authentication decision

Use [Neon Managed Better Auth](https://neon.com/docs/auth/guides/plugins/magic-link) on the staging branch. Its magic links verify mailbox control. Branch-specific sessions avoid a shared Supabase identity store. The app still needs an explicit identity bridge because a pooled SQL connection has no automatic Supabase JWT context. Only the server may associate a verified identity with a manually approved email and a matching capture. PostgreSQL enforces membership inside a transaction with a restricted local role.

Supabase Auth already implements the existing invites, JWT claims and PostgREST access. Keeping it for staging would require a separate isolated tenant and JWT verification before every Neon transaction. Reusing a production tenant would mix identities and break isolation. Production stays unchanged.

## Future clients

Prefer one project per unrelated client for separate administrator, compute and billing boundaries. A branch is suitable for disposable demos inside a client project. Start from a clean schema branch. For a licensed workspace promote only reviewed setup data, reissue authentication and recheck membership, domains, email, plan and expiry. A branch clone can include Auth data, pending invitations and demo records. Never promote those wholesale.

[Free plan](https://neon.com/docs/introduction/plans) assumptions are 100 projects, 10 branches per project, 1 GB per project, 20 GB total account storage and 100 CU-hours per project each month. Allow for first-request latency after scale-to-zero. Budget Launch at $0.106 per CU-hour plus storage when compute or storage exceeds Free, always-on compute is needed or longer recovery history is required. Check current branch pricing and project quotas separately before adding tenants. Launch alone may not raise the project cap.
