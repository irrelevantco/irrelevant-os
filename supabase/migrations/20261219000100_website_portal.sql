begin;
create table private.website_requests(
 id uuid primary key default gen_random_uuid(), request_id uuid unique not null,
 source_hash text not null, submission jsonb not null check(jsonb_typeof(submission)='object' and octet_length(submission::text)<=16384),
 created_at timestamptz not null default now(), notified_at timestamptz
);
create index website_recent on private.website_requests(created_at);
create table private.website_paypal_events(event_id text primary key, event_kind text not null, received_at timestamptz not null default now());
revoke all on private.website_requests,private.website_paypal_events from public,anon,authenticated;
create function public.website_capture(request_id uuid,source_hash text,submission jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare saved private.website_requests;
begin
 perform pg_advisory_xact_lock(19510119);
 select * into saved from private.website_requests w where w.request_id=$1;
 if found then
   if saved.submission<>$3 then return '{"conflict":true}'; end if;
 else
   if (select count(*) from private.website_requests w where w.created_at>now()-interval '10 minutes' and w.source_hash=$2)>=5
      or (select count(*) from private.website_requests w where w.created_at>now()-interval '10 minutes')>=100
      or (select count(*) from private.website_requests w where w.created_at>now()-interval '10 minutes' and lower(w.submission->>'contact')=lower($3->>'contact'))>=3 then
     return '{"limited":true}';
   end if;
   insert into private.website_requests(request_id,source_hash,submission) values($1,$2,$3) returning * into saved;
 end if;
 return jsonb_build_object('id',saved.id,'notified',saved.notified_at is not null);
end $$;
create function public.website_notified(capture_id uuid) returns void language sql security definer set search_path='' as $$
 update private.website_requests set notified_at=now() where id=$1 and notified_at is null;
$$;
create function public.website_paypal_event(event_id text,event_kind text) returns void language sql security definer set search_path='' as $$
 insert into private.website_paypal_events values($1,$2,now()) on conflict do nothing;
$$;
revoke all on function public.website_capture(uuid,text,jsonb),public.website_notified(uuid),public.website_paypal_event(text,text) from public,anon,authenticated;
grant execute on function public.website_capture(uuid,text,jsonb),public.website_notified(uuid),public.website_paypal_event(text,text) to service_role;

-- This record is an operator assignment only. No key or billing automation.
-- A profile is an expression of interest. It never grants access.
create table private.website_demo_profiles(
 capture_id uuid primary key references private.website_requests(id) on delete cascade,
 workspace text not null, modules jsonb not null,
 stage text not null check(stage in ('built','ranked','plan','free')),
 updated_at timestamptz not null default now()
);
revoke all on private.website_demo_profiles from public,anon,authenticated;
create function public.website_demo_update(claim_key uuid,setup jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare target uuid; step text := setup->>'stage';
begin
 select id into target from private.website_requests where request_id=claim_key
 and submission->>'claim'='Free Spotlight visit' and length(submission->>'preferred')>0
 and created_at>now()-interval '24 hours' for update;
 if not found then return null; end if;
 if step='built' then
   insert into private.website_demo_profiles(capture_id,workspace,modules,stage)
   values(target,setup->>'workspace',setup->'modules',step) on conflict do nothing;
 else
   update private.website_demo_profiles set stage=step,updated_at=now()
   where capture_id=target and workspace=setup->>'workspace' and modules=setup->'modules'
   and ((stage='built' and step='ranked') or (stage='ranked' and step in ('plan','free')));
 end if;
 if exists(select 1 from private.website_demo_profiles where capture_id=target and stage=step
 and workspace=setup->>'workspace' and modules=setup->'modules') then return target; end if;
 return null;
end $$;
revoke all on function public.website_demo_update(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.website_demo_update(uuid,jsonb) to service_role;

create table private.portal_plans(
 capture_id uuid unique references private.website_demo_profiles(capture_id),
 organization_id uuid primary key references public.organizations(id) on delete cascade,
 user_id uuid not null unique references auth.users(id),
 plan text not null check(plan in ('launch','transfer','operator','portfolio','demo')),
 expires_at timestamptz, created_at timestamptz not null default now(),
 check ((plan='demo')=(expires_at is not null))
);
revoke all on private.portal_plans from public,anon,authenticated;
create function public.portal_provision(account uuid,company text,chosen_plan text,capture_id uuid default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare org uuid; b uuid; label text;
begin
 if (select enabled from private.company_admission_config where singleton) then
  raise exception 'Verified site admission required';
 end if;
 if not exists(select 1 from auth.users where id=account and raw_app_meta_data->>'portal_invited'='true')
 or exists(select 1 from public.organization_members where user_id=account) then
  raise exception 'Expected a new invited account';
 end if;
 if capture_id is not null then
  select d.workspace into company from private.website_demo_profiles d
  join private.website_requests r on r.id=d.capture_id
  join auth.users u on u.id=account and lower(u.email)=lower(r.submission->>'contact')
  where d.capture_id=$4 and chosen_plan<>'demo';
  if not found then raise exception 'Profile and invite must match'; end if;
 end if;
 insert into public.organizations(name) values(case when chosen_plan='demo' then 'Spotlight Demo' else trim(company) end) returning id into org;
 insert into private.portal_plans(capture_id,organization_id,user_id,plan,expires_at)
 values($4,org,account,chosen_plan,case when chosen_plan='demo' then now()+interval '24 hours' end);
 insert into public.organization_members(organization_id,user_id,role) values(org,account,case when chosen_plan='demo' then 'member' else 'owner' end);
 if chosen_plan='demo' then
  foreach label in array array['Sample Printworks','Sample Garden Studio','Sample Ceramics'] loop
   insert into public.businesses(organization_id,name,industry,location,created_by)
    values(org,label,'Demonstration','Example Town',account) returning id into b;
   insert into public.leads(organization_id,business_id,created_by) values(org,b,account);
  end loop;
 end if;
 return org;
end $$;
revoke all on function public.portal_provision(uuid,text,text,uuid) from public,anon,authenticated;
grant execute on function public.portal_provision(uuid,text,text,uuid) to service_role;

-- Preserve the existing member, owner, and company verification checks.
-- Expired demo sessions cannot read through the optimized CRM policies either.
create or replace function private.is_member(org uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.organization_members m where m.organization_id=org and m.user_id=auth.uid())
 and not exists(select 1 from private.portal_plans p where p.user_id=auth.uid() and p.expires_at<=now())
 and (private.platform_operator() or (not (select enabled from private.company_admission_config where singleton) and not exists(select 1 from private.company_sites s where s.organization_id=org)) or exists(select 1 from private.company_sites s where s.organization_id=org and s.enabled and s.verified_at is not null));
$$;
create or replace function private.is_owner(org uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.organization_members m where m.organization_id=org and m.user_id=auth.uid() and m.role='owner')
 and not exists(select 1 from private.portal_plans p where p.user_id=auth.uid() and p.expires_at<=now())
 and (private.platform_operator() or (not (select enabled from private.company_admission_config where singleton) and not exists(select 1 from private.company_sites s where s.organization_id=org)) or exists(select 1 from private.company_sites s where s.organization_id=org and s.enabled and s.verified_at is not null));
$$;

create function public.portal_access() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.portal_plans p where p.user_id=auth.uid() and private.is_member(p.organization_id));
$$;
revoke all on function public.portal_access() from public,anon;
grant execute on function public.portal_access() to authenticated;
create function public.portal_setup(org uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('workspace',d.workspace,'modules',d.modules,'plan',p.plan)
 from private.portal_plans p join private.website_demo_profiles d using(capture_id)
 where p.organization_id=org and p.user_id=auth.uid() and private.is_owner(org);
$$;
revoke all on function public.portal_setup(uuid) from public,anon;
grant execute on function public.portal_setup(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
