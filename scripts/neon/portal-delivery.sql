-- PR 7 staging only. Run once in a single transaction after website-resume.sql.
begin;
do $$begin
 if (select count(*) from auth.preview_history)<>38 or to_regclass('private.website_resume') is null then
   raise exception 'Preview ledger and website resume required';
 end if;
end$$;

create table private.portal_delivery (
 id uuid primary key,
 org uuid not null references private.portal_plans(organization_id) on delete cascade,
 kind text not null check(kind in ('request','done','file','profile','approval')),
 body text not null check(length(trim(body)) between 1 and 1600),
 link text,
 parent uuid,
 created_at timestamptz not null default now(),
 unique(org,id),
 foreign key(org,parent) references private.portal_delivery(org,id),
 check ((kind='done')=(parent is not null)),
 check ((kind='file')=(link is not null))
);
create unique index portal_one_completion on private.portal_delivery(parent) where parent is not null;
create index portal_delivery_org on private.portal_delivery(org,created_at desc);
create table private.portal_delivery_mail (
 event_id uuid primary key references private.portal_delivery(id) on delete cascade,
 audience text not null check(audience in ('operator','client')),
 status text not null default 'queued' check(status in ('queued','sent','failed'))
);
alter table private.portal_delivery enable row level security;
alter table private.portal_delivery_mail enable row level security;
revoke all on private.portal_delivery, private.portal_delivery_mail from public,anon,authenticated,service_role;

-- The operator is an unlinked owner. A client with the Operator tier is not staff.
create function private.delivery_staff() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.portal_plans p where p.user_id=auth.uid()
   and p.plan='operator' and p.capture_id is null and private.is_owner(p.organization_id))
$$;
revoke all on function private.delivery_staff() from public,anon,authenticated;

create function public.delivery_clients() returns table(org uuid,business text,contact text,town text,package text,spotlight text)
language sql stable security definer set search_path='' as $$
 select p.organization_id,o.name::text,u.email::text,r.submission->>'town',p.plan,r.submission->>'preferred'
 from private.portal_plans p join public.organizations o on o.id=p.organization_id
 join auth.users u on u.id=p.user_id
 left join private.website_requests r on r.id=p.capture_id
 where p.plan<>'demo' and (private.delivery_staff() or
   (p.user_id=auth.uid() and private.is_owner(p.organization_id)))
 order by o.name
$$;

create function public.delivery_claims() returns table(business text,preferred text,received timestamptz,notified boolean,linked boolean)
language sql stable security definer set search_path='' as $$
 select r.submission->>'business',r.submission->>'preferred',r.created_at,r.notified_at is not null,p.organization_id is not null
 from private.website_requests r left join private.portal_plans p on p.capture_id=r.id
 where private.delivery_staff() order by r.created_at desc
$$;

create function public.delivery_activity() returns table(id uuid,org uuid,kind text,body text,link text,parent uuid,created_at timestamptz,mail text)
language sql stable security definer set search_path='' as $$
 select e.id,e.org,e.kind,e.body,e.link,e.parent,e.created_at,m.status
 from private.portal_delivery e join public.delivery_clients() c on c.org=e.org
 left join private.portal_delivery_mail m on m.event_id=e.id
 order by e.created_at desc
$$;

create function public.delivery_add(target uuid, event uuid, action text, message text, url text, request uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.delivery_clients() c where c.org=target)
   or (action<>'request' and not private.delivery_staff())
   or (action='done' and not exists(select 1 from private.portal_delivery where org=target and id=request and kind='request'))
   or (url is not null and (length(url)>2048 or url !~ '^https://[a-zA-Z0-9.-]+(/[^[:space:]]*)?$'))
 then raise exception 'Unavailable'; end if;
 insert into private.portal_delivery(id,org,kind,body,link,parent)
 values(event,target,action,trim(message),url,request);
 if action<>'profile' then
   insert into private.portal_delivery_mail(event_id,audience)
   values(event,case when action='request' then 'operator' else 'client' end);
 end if;
end$$;

revoke all on function public.delivery_clients(), public.delivery_claims(), public.delivery_activity(), public.delivery_add(uuid,uuid,text,text,text,uuid) from public,anon;
grant execute on function public.delivery_clients(), public.delivery_claims(), public.delivery_activity(), public.delivery_add(uuid,uuid,text,text,text,uuid) to authenticated;
commit;
