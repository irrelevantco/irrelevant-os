begin;
alter table public.workspace_blueprints add column industry text not null default 'general' check(industry in ('general','cleaning','trades','landscaping','food','beauty','manufacturing','staffing','agency','creator'));
create table public.service_jobs (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 name text not null check(length(btrim(name)) between 1 and 120), customer text not null default '' check(length(customer)<=120),
 due_on date not null, status text not null default 'planned' check(status in ('planned','in_progress','complete','cancelled')),
 created_at timestamptz not null default now()
);
create index service_jobs_by_org on public.service_jobs(organization_id,due_on);
alter table public.service_jobs enable row level security;
revoke all on public.service_jobs from public,anon,authenticated;
grant select,insert,update on public.service_jobs to authenticated;
create policy owner_read on public.service_jobs for select to authenticated using(private.is_owner(organization_id));
create policy owner_insert on public.service_jobs for insert to authenticated with check(private.is_owner(organization_id));
create policy owner_update on public.service_jobs for update to authenticated using(private.is_owner(organization_id)) with check(private.is_owner(organization_id));
create trigger workspace_module_log before insert or update on public.service_jobs for each row execute function private.log_workspace_module_change();
notify pgrst,'reload schema';
commit;
