begin;
create table public.workspace_blueprints (
 organization_id uuid primary key references public.organizations(id),
 preset text not null check(preset in ('agency','service','manufacturing','staffing','creator')),
 goals text[] not null check(cardinality(goals) between 1 and 5 and goals <@ array['growth','production','recruiting','team','content']),
 team_size text not null check(team_size in ('solo','2-10','11-50','51+')),
 tips boolean not null default true,
 navigation jsonb not null check(jsonb_typeof(navigation)='object' and octet_length(navigation::text)<=16000),
 revision integer not null default 1 check(revision>0), updated_at timestamptz not null default now()
);
create table public.production_orders (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 name text not null check(length(btrim(name)) between 1 and 120), work_center text not null default '' check(length(work_center)<=100),
 quantity integer not null check(quantity between 1 and 10000000), due_on date not null,
 status text not null default 'planned' check(status in ('planned','in_progress','complete','cancelled')),
 created_at timestamptz not null default now()
);
create index production_by_org on public.production_orders(organization_id,due_on);
create table public.staffing_applicants (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 name text not null check(length(btrim(name)) between 1 and 120), work_email text not null default '' check(length(work_email)<=254),
 role text not null default '' check(length(role)<=100), status text not null default 'new' check(status in ('new','contacted','interview','placed','closed')),
 created_at timestamptz not null default now()
);
create index applicants_by_org on public.staffing_applicants(organization_id,created_at);
create table public.staffing_clients (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 name text not null check(length(btrim(name)) between 1 and 120), contact_email text not null default '' check(length(contact_email)<=254),
 status text not null default 'active' check(status in ('active','inactive')), created_at timestamptz not null default now()
);
create index staffing_clients_by_org on public.staffing_clients(organization_id,name);
create function private.log_workspace_module_change() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not private.is_owner(new.organization_id) then raise exception 'Workspace owner access required';end if;
 if tg_op='UPDATE' and new.organization_id is distinct from old.organization_id then raise exception 'Workspace ownership cannot change';end if;
 if tg_table_name='workspace_blueprints' and tg_op='UPDATE' then
  if new.revision<>old.revision+1 then raise exception 'Reload the workspace setup before saving';end if;
 end if;
 insert into public.audit_events(organization_id,entity_type,entity_id,action,changed_fields,actor_id)
 values(new.organization_id,tg_table_name,case when tg_table_name='workspace_blueprints' then new.organization_id else (to_jsonb(new)->>'id')::uuid end,lower(tg_op),array['record'],auth.uid());
 return new;
end $$;
revoke all on function private.log_workspace_module_change() from public,anon,authenticated;
do $$ declare t text; begin
 foreach t in array array['workspace_blueprints','production_orders','staffing_applicants','staffing_clients'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert,update on public.%I to authenticated',t);
 execute format('create policy owner_read on public.%I for select to authenticated using(private.is_owner(organization_id))',t);
 execute format('create policy owner_insert on public.%I for insert to authenticated with check(private.is_owner(organization_id))',t);
 execute format('create policy owner_update on public.%I for update to authenticated using(private.is_owner(organization_id)) with check(private.is_owner(organization_id))',t);
 execute format('create trigger workspace_module_log before insert or update on public.%I for each row execute function private.log_workspace_module_change()',t);
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
