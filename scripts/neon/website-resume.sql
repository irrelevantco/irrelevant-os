-- Additive PR preview extension. Run once against the isolated staging database.
-- No grants or changes to the portal, its roles or its migration ledger.
begin;
do $$begin
 if (select count(*) from auth.preview_history)<>38 then raise exception 'Preview ledger required'; end if;
end$$;
create table if not exists private.website_resume (
 capture_id uuid primary key references private.website_requests(id) on delete cascade,
 state jsonb not null default '{}',
 verified_at timestamptz,
 receipt_sent_at timestamptz,
 updated_at timestamptz not null default now()
);
create table if not exists private.website_passes (
 digest text primary key,
 capture_id uuid not null references private.website_resume(capture_id) on delete cascade,
 purpose text not null check (purpose in ('email','code','email-session')),
 expires_at timestamptz not null,
 attempts int not null default 0
);
create index if not exists website_pass_capture on private.website_passes(capture_id,purpose);
create table if not exists private.website_limits (
 bucket text primary key, hits integer not null, expires_at timestamptz not null
);
revoke all on private.website_resume,private.website_passes,private.website_limits from public,anon,authenticated,service_role;
commit;
