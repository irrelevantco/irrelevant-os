begin;
create table private.company_admission_events(id bigint generated always as identity primary key,site_id uuid not null references private.company_sites(id),actor_id uuid not null references auth.users(id),action text not null,created_at timestamptz not null default now());
revoke all on private.company_admission_events from public,anon,authenticated;
create function private.log_company_admission() returns trigger language plpgsql security definer set search_path='' as $$begin
 if auth.uid() is null then raise exception 'An authenticated actor is required';end if;
 insert into private.company_admission_events(site_id,actor_id,action) values(new.id,auth.uid(),case when tg_op='INSERT' then 'approved' when old.enabled is distinct from new.enabled then case when new.enabled then 'resumed' else 'suspended' end when old.verified_at is null and new.verified_at is not null then 'website_verified' else 'challenge_updated' end);return new;
end $$;
revoke all on function private.log_company_admission() from public,anon,authenticated;
create trigger company_admission_audit after insert or update on private.company_sites for each row execute function private.log_company_admission();
commit;
