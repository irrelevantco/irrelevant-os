begin;
-- The optimized CRM SELECT policies use this set-returning membership helper.
-- Keep it subject to the same license/suspension check as other RLS policies.
create or replace function private.member_organization_ids() returns setof uuid language sql stable security definer set search_path='' as $$
 select m.organization_id from public.organization_members m where m.user_id=auth.uid() and private.is_member(m.organization_id);
$$;
commit;
