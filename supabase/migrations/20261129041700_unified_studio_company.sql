begin;
-- Presentation presets never grant access or change the meaning of CRM records.
create table public.studio_preferences (
 organization_id uuid primary key references public.organizations(id),
 workflow text not null default 'agency' check(workflow in ('agency','company','creator')),
 payroll_provider text not null default 'undecided' check(payroll_provider in ('undecided','existing','accountant')),
 payroll_cadence text not null default 'biweekly' check(payroll_cadence in ('weekly','biweekly','semimonthly','monthly')),
 updated_at timestamptz not null default now()
);
create table public.company_employees (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 name text not null check(length(btrim(name)) between 1 and 120),
 work_email text not null default '' check(length(work_email)<=254),
 employee_code text not null default '' check(length(employee_code)<=40),
 department text not null default '' check(length(department)<=100),
 status text not null default 'active' check(status in ('active','inactive')),
 created_at timestamptz not null default now(), unique(organization_id,id)
);
create unique index employee_code_per_org on public.company_employees(organization_id,lower(employee_code)) where employee_code<>'';
create table public.company_shifts (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), employee_id uuid not null,
 starts_at timestamptz not null, ends_at timestamptz not null,
 status text not null default 'scheduled' check(status in ('scheduled','cancelled')),
 created_at timestamptz not null default now(),
 check(ends_at>starts_at and ends_at-starts_at<=interval '24 hours'),
 foreign key(organization_id,employee_id) references public.company_employees(organization_id,id)
);
create index company_shift_schedule on public.company_shifts(organization_id,starts_at);
create index company_shift_employee on public.company_shifts(organization_id,employee_id,starts_at);
create table public.studio_projects (
 id text not null check(id ~ '^[a-f0-9]{32}$'), organization_id uuid not null references public.organizations(id),
 name text not null check(length(name) between 1 and 100), client text not null default '' check(length(client)<=100),
 updated_at timestamptz not null default now(), primary key(organization_id,id)
);
-- Serialize overlap checks by employee across concurrent owner requests.
create function private.check_company_shift() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 perform 1 from public.company_employees where organization_id=new.organization_id and id=new.employee_id and (status='active' or new.status='cancelled') for update;
 if not found then raise exception 'Choose an active employee in this workspace';end if;
 if new.status='scheduled' and exists(select 1 from public.company_shifts s where s.organization_id=new.organization_id and s.employee_id=new.employee_id and s.id<>new.id and s.status='scheduled' and tstzrange(s.starts_at,s.ends_at,'[)') && tstzrange(new.starts_at,new.ends_at,'[)')) then
 raise exception 'This employee already has an overlapping shift';end if;
 return new;
end $$;
revoke all on function private.check_company_shift() from public,anon,authenticated;
create trigger company_shift_overlap before insert or update on public.company_shifts for each row execute function private.check_company_shift();
-- DB events omit personal field values; all changes remain attributable.
create function private.log_studio_change() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not private.is_owner(new.organization_id) then raise exception 'Workspace owner access required';end if;
 if tg_op='UPDATE' and new.organization_id is distinct from old.organization_id then raise exception 'Workspace ownership cannot change';end if;
 insert into public.audit_events(organization_id,entity_type,entity_id,action,changed_fields,actor_id)
 values(new.organization_id,tg_table_name,case when tg_table_name in ('studio_preferences','studio_projects') then new.organization_id else (to_jsonb(new)->>'id')::uuid end,lower(tg_op),array['record'],auth.uid());
 return new;
end $$;
revoke all on function private.log_studio_change() from public,anon,authenticated;
alter table public.studio_preferences enable row level security;
revoke all on public.studio_preferences from public,anon,authenticated;
grant select,insert,update on public.studio_preferences to authenticated;
create policy owner_read on public.studio_preferences for select to authenticated using(private.is_owner(organization_id));
create policy owner_insert on public.studio_preferences for insert to authenticated with check(private.is_owner(organization_id));
create policy owner_update on public.studio_preferences for update to authenticated using(private.is_owner(organization_id)) with check(private.is_owner(organization_id));
create trigger studio_change_log before insert or update on public.studio_preferences for each row execute function private.log_studio_change();
alter table public.company_employees enable row level security;
revoke all on public.company_employees from public,anon,authenticated;
grant select,insert,update on public.company_employees to authenticated;
create policy owner_read on public.company_employees for select to authenticated using(private.is_owner(organization_id));
create policy owner_insert on public.company_employees for insert to authenticated with check(private.is_owner(organization_id));
create policy owner_update on public.company_employees for update to authenticated using(private.is_owner(organization_id)) with check(private.is_owner(organization_id));
create trigger studio_change_log before insert or update on public.company_employees for each row execute function private.log_studio_change();
alter table public.company_shifts enable row level security;
revoke all on public.company_shifts from public,anon,authenticated;
grant select,insert,update on public.company_shifts to authenticated;
create policy owner_read on public.company_shifts for select to authenticated using(private.is_owner(organization_id));
create policy owner_insert on public.company_shifts for insert to authenticated with check(private.is_owner(organization_id));
create policy owner_update on public.company_shifts for update to authenticated using(private.is_owner(organization_id)) with check(private.is_owner(organization_id));
create trigger studio_change_log before insert or update on public.company_shifts for each row execute function private.log_studio_change();
alter table public.studio_projects enable row level security;
revoke all on public.studio_projects from public,anon,authenticated;
grant select,insert,update on public.studio_projects to authenticated;
create policy owner_read on public.studio_projects for select to authenticated using(private.is_owner(organization_id));
create policy owner_insert on public.studio_projects for insert to authenticated with check(private.is_owner(organization_id));
create policy owner_update on public.studio_projects for update to authenticated using(private.is_owner(organization_id)) with check(private.is_owner(organization_id));
create trigger studio_change_log before insert or update on public.studio_projects for each row execute function private.log_studio_change();
notify pgrst,'reload schema';
commit;
