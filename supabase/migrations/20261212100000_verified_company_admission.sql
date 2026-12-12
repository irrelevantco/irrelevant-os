begin;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create table private.platform_operators(user_id uuid primary key references auth.users(id));
create table private.company_admission_config(singleton boolean primary key default true check(singleton),enabled boolean not null default false,verification_key text check(verification_key ~ '^[a-f0-9]{64}$'));
insert into private.company_admission_config(singleton) values(true);
create table private.company_sites(
 id uuid primary key default gen_random_uuid(), domain text not null unique check(domain ~ '^[a-z0-9]([a-z0-9.-]{0,250}[a-z0-9])?\.[a-z]{2,63}$' and domain not like '%..%'),
 account_email text not null check(length(account_email)<=254), company_name text not null check(length(btrim(company_name)) between 2 and 100),
 enabled boolean not null default true,organization_id uuid unique references public.organizations(id),
 challenge text,challenge_user uuid references auth.users(id),challenge_until timestamptz,verified_at timestamptz,approved_by uuid not null references auth.users(id),created_at timestamptz not null default now()
);
revoke all on private.platform_operators,private.company_admission_config,private.company_sites from public,anon,authenticated;
create function private.platform_operator() returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from private.platform_operators where user_id=auth.uid())$$;
revoke all on function private.platform_operator() from public,anon,authenticated;
-- Approved sites are a licensing/admission boundary, in addition to membership.
-- Existing organizations without a site registration retain their current access.
create or replace function private.is_member(org uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.organization_members m where m.organization_id=org and m.user_id=auth.uid())
 and (private.platform_operator() or not exists(select 1 from private.company_sites s where s.organization_id=org) or exists(select 1 from private.company_sites s where s.organization_id=org and s.enabled and s.verified_at is not null));
$$;
create or replace function private.is_owner(org uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.organization_members m where m.organization_id=org and m.user_id=auth.uid() and m.role='owner')
 and (private.platform_operator() or not exists(select 1 from private.company_sites s where s.organization_id=org) or exists(select 1 from private.company_sites s where s.organization_id=org and s.enabled and s.verified_at is not null));
$$;
create or replace function public.create_organization(organization_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare new_id uuid;begin
 if auth.uid() is null then raise exception 'Authentication required';end if;
 if (select enabled from private.company_admission_config where singleton) and not private.platform_operator() then raise exception 'Verify an approved company website before creating a workspace';end if;
 if char_length(btrim(organization_name)) not between 2 and 100 then raise exception 'Organization name must be 2 to 100 characters';end if;
 insert into public.organizations(name) values(btrim(organization_name)) returning id into new_id;
 insert into public.organization_members(organization_id,user_id,role) values(new_id,auth.uid(),'owner');return new_id;
end $$;
create function private.company_admission(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare op text:=coalesce(payload->>'op','state'); u uuid:=auth.uid(); mail text;confirmed timestamptz; cfg private.company_admission_config; s private.company_sites;org uuid; exp bigint; signed text; expected text;domain_input text;begin
 if u is null then raise exception 'Authentication required';end if;
 select lower(email),email_confirmed_at into mail,confirmed from auth.users where id=u;
 select * into cfg from private.company_admission_config where singleton;
 if op='state' then
 return jsonb_build_object('enabled',cfg.enabled,'operator',private.platform_operator(),'sites',coalesce((select jsonb_agg(jsonb_build_object('id',id,'domain',domain,'company_name',company_name,'challenge',case when challenge_user=u and challenge_until>now() then challenge else null end,'organization_id',organization_id,'verified',verified_at is not null)) from private.company_sites where account_email=mail and enabled),'[]'::jsonb));
 elsif op in ('list','register','suspend','resume') then
 if not private.platform_operator() then raise exception 'Assigned operator access required';end if;
 if op='register' then
 domain_input:=lower(btrim(payload->>'domain'));
 if domain_input like 'www.%' then raise exception 'Use the root domain without www';end if;
 if confirmed is null then raise exception 'Confirm operator email first';end if;
 if (payload->>'email') !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Use a valid company account email';end if;
 insert into private.company_sites(domain,account_email,company_name,approved_by) values(domain_input,lower(btrim(payload->>'email')),btrim(payload->>'name'),u);
 elsif op in ('suspend','resume') then
 update private.company_sites set enabled=(op='resume') where id=(payload->>'id')::uuid;
 end if;
 if op<>'list' then insert into public.audit_events(organization_id,entity_type,entity_id,action,changed_fields,actor_id)
 select m.organization_id,'company_admission',s0.id,op,array['site_status'],u from private.company_sites s0 join public.organization_members m on m.organization_id=s0.organization_id and m.user_id=u where s0.id=case when op='register' then (select id from private.company_sites where domain=domain_input) else (payload->>'id')::uuid end;end if;
 return jsonb_build_object('sites',coalesce((select jsonb_agg(jsonb_build_object('id',id,'domain',domain,'email',account_email,'company_name',company_name,'enabled',enabled,'organization_id',organization_id,'verified_at',verified_at)) from private.company_sites),'[]'::jsonb),'enabled',cfg.enabled,'verifier_configured',cfg.verification_key is not null);
 end if;
 if not cfg.enabled then raise exception 'Company admissions are not enabled';end if;
 if confirmed is null then raise exception 'Confirm your email before verifying a website';end if;
 select * into s from private.company_sites where id=(payload->>'id')::uuid and account_email=mail and enabled for update;
 if not found then raise exception 'Choose an approved website assigned to this email';end if;
 if op='challenge' then
 if s.organization_id is not null then return jsonb_build_object('organization_id',s.organization_id);end if;
 if s.challenge_user is distinct from u or s.challenge_until is null or s.challenge_until<=now() then
 update private.company_sites set challenge=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''),challenge_user=u,challenge_until=now()+interval '24 hours' where id=s.id returning * into s;
 end if;
 return jsonb_build_object('challenge',s.challenge,'domain',s.domain);
 elsif op='finish' then
 if s.organization_id is not null then return jsonb_build_object('organization_id',s.organization_id);end if;
 if cfg.verification_key is null or s.challenge_user is distinct from u or s.challenge_until<=now() or s.challenge is null then raise exception 'Start website verification again';end if;
 exp:=(payload->>'expires')::bigint;
 if exp<extract(epoch from now()) or exp>extract(epoch from now())+360 then raise exception 'Verification proof expired';end if;
 signed:=s.id::text||'|'||s.challenge||'|'||u::text||'|'||exp::text;
 expected:=encode(extensions.hmac(convert_to(signed,'UTF8'),decode(cfg.verification_key,'hex'),'sha256'),'hex');
 if expected is distinct from payload->>'signature' then raise exception 'Website proof could not be verified';end if;
 insert into public.organizations(name) values(s.company_name) returning id into org;
 insert into public.organization_members(organization_id,user_id,role) values(org,u,'owner');
 insert into public.organization_members(organization_id,user_id,role) select org,user_id,'owner' from private.platform_operators on conflict do nothing;
 update private.company_sites set organization_id=org,verified_at=now(),challenge=null,challenge_until=null where id=s.id;
 insert into public.audit_events(organization_id,entity_type,entity_id,action,changed_fields,actor_id) values(org,'company_admission',s.id,'verified',array['website_control'],u);
 return jsonb_build_object('organization_id',org);
 end if;
 raise exception 'Unknown admission action';
end $$;
revoke all on function private.company_admission(jsonb) from public,anon,authenticated;
create function public.company_admission(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$select private.company_admission(payload)$$;
grant execute on function private.company_admission(jsonb) to authenticated;
revoke all on function public.company_admission(jsonb) from public,anon;
grant execute on function public.company_admission(jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
