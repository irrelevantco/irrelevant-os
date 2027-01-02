-- Additive PR #7 extension. No CRM records are inserted by this transaction.
begin;
do $$begin
 if (select count(*) from auth.preview_history)<>38 or to_regclass('private.portal_delivery') is null then
 raise exception 'Isolated preview required'; end if;
end$$;
create table public.portal_hot (
 organization_id uuid not null,
 lead_id uuid not null,
 flagged_at timestamptz not null default now(),
 primary key(organization_id,lead_id),
 foreign key(organization_id,lead_id) references public.leads(organization_id,id) on delete cascade
);
alter table public.portal_hot enable row level security;
revoke all on public.portal_hot from public,anon,authenticated,service_role;
grant select,insert,delete on public.portal_hot to authenticated;
create policy portal_hot_owner on public.portal_hot for all to authenticated
 using (private.is_owner(organization_id) and exists(select 1 from public.leads l where (l.organization_id,l.id)=(portal_hot.organization_id,portal_hot.lead_id) and l.deleted_at is null))
 with check (private.is_owner(organization_id) and exists(select 1 from public.leads l where (l.organization_id,l.id)=(portal_hot.organization_id,portal_hot.lead_id) and l.deleted_at is null and l.status not in ('Lost','Won','Suppressed')));

create table public.portal_work (
 organization_id uuid not null references private.portal_plans(organization_id) on delete cascade,
 user_id uuid not null default auth.uid(),
 kind text not null check(kind in ('workflow','offer','read')),
 item text not null check(length(item) between 1 and 100),
 detail text not null default '' check(length(detail)<=2000),
 saved_at timestamptz not null default now(),
 primary key(organization_id,user_id,kind,item)
);
alter table public.portal_work enable row level security;
revoke all on public.portal_work from public,anon,authenticated,service_role;
grant select,insert,delete on public.portal_work to authenticated;
create policy portal_work_owner on public.portal_work for all to authenticated
 using(user_id=auth.uid() and private.is_owner(organization_id))
 with check(user_id=auth.uid() and private.is_owner(organization_id));

create table private.playbook_history (
 organization_id uuid not null,
 source_id bigint not null,
 lead_id uuid not null,
 original jsonb not null,
 imported_at timestamptz not null default now(),
 primary key(organization_id,source_id),
 unique(organization_id,lead_id),
 foreign key(organization_id,lead_id) references public.leads(organization_id,id) on delete cascade
);
alter table private.playbook_history enable row level security;
revoke all on private.playbook_history from public,anon,authenticated,service_role;
create function public.portal_callable(org uuid,lead uuid) returns boolean language sql stable security definer set search_path='' as $$
 select private.is_member(org) and exists(select 1 from public.leads l where l.organization_id=org and l.id=lead and l.deleted_at is null and l.status not in ('Lost','Won','Suppressed')) and not private.playbook_blocked(org,lead)
$$;
revoke all on function public.portal_callable(uuid,uuid) from public,anon;
grant execute on function public.portal_callable(uuid,uuid) to authenticated;
commit;
