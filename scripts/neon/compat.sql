-- Run once on a clean, dedicated Neon database without the Data API.
-- These local profile mirrors are independent of the managed neon_auth schema.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
grant authenticated to current_user;
create schema auth;
create table auth.users(
 id uuid primary key, email text not null, email_confirmed_at timestamptz,
 raw_app_meta_data jsonb not null default '{}',raw_user_meta_data jsonb not null default '{}',
 created_at timestamptz not null default now()
);
create unique index invited_email on auth.users(lower(email));
create table auth.sessions(
 id uuid primary key,user_id uuid references auth.users on delete cascade,
 created_at timestamptz default now(),updated_at timestamptz default now(),user_agent text,ip inet
);
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
create function auth.jwt() returns jsonb language sql stable as $$
 select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)
$$;
grant usage on schema auth to authenticated;
revoke all on all tables in schema auth from public,authenticated,anon,service_role;
create table auth.preview_invites(
 email text primary key check(email=lower(email)), company text not null,
 plan text not null check(plan in ('launch','transfer','operator','portfolio','demo')),
 capture_id uuid unique, expires_at timestamptz not null,
 subject text unique, account uuid unique references auth.users
);
