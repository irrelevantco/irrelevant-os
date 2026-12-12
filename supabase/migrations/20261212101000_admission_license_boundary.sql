begin;
alter table private.company_admission_config add constraint configured_admission_verifier check(not enabled or verification_key is not null);
create or replace function private.is_member(org uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.organization_members m where m.organization_id=org and m.user_id=auth.uid())
 and (private.platform_operator() or (not (select enabled from private.company_admission_config where singleton) and not exists(select 1 from private.company_sites s where s.organization_id=org)) or exists(select 1 from private.company_sites s where s.organization_id=org and s.enabled and s.verified_at is not null));
$$;
create or replace function private.is_owner(org uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.organization_members m where m.organization_id=org and m.user_id=auth.uid() and m.role='owner')
 and (private.platform_operator() or (not (select enabled from private.company_admission_config where singleton) and not exists(select 1 from private.company_sites s where s.organization_id=org)) or exists(select 1 from private.company_sites s where s.organization_id=org and s.enabled and s.verified_at is not null));
$$;
notify pgrst,'reload schema';
commit;
