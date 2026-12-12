begin;
create table public.studio_references (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 name text not null check(length(name) between 1 and 120), kind text not null check(kind in ('profile','taste','clip','telemetry','decisions','notes')),
 source_filename text not null check(length(source_filename) between 1 and 160), sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 document jsonb not null check(jsonb_typeof(document)='object' and octet_length(document::text)<=160000),
 ratio text check(ratio in ('9:16','16:9','1:1')), created_at timestamptz not null default now(),
 unique(organization_id,id),unique(organization_id,sha256)
);
alter table public.studio_references enable row level security;
revoke all on public.studio_references from public,anon,authenticated;
grant select,insert on public.studio_references to authenticated;
create policy owner_read on public.studio_references for select to authenticated using(private.is_owner(organization_id));
create policy owner_insert on public.studio_references for insert to authenticated with check(private.is_owner(organization_id));
create trigger workspace_module_log before insert on public.studio_references for each row execute function private.log_workspace_module_change();
alter table public.studio_preferences add column creative_reference_id uuid;
alter table public.studio_preferences add constraint selected_creative_reference foreign key(organization_id,creative_reference_id) references public.studio_references(organization_id,id);
notify pgrst,'reload schema';
commit;
