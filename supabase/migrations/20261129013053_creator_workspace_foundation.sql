begin;
-- Workspace experience is a product context, never an authorization role or paid entitlement.
create table public.workspace_experiences (
 organization_id uuid primary key references public.organizations(id),
 kind text not null check(kind in ('business','creator','agency')),
 revision integer not null default 1 check(revision>0), updated_at timestamptz not null default now()
);
create table public.creator_profiles (
 organization_id uuid primary key references public.organizations(id),
 document jsonb not null, revision integer not null check(revision>0), updated_at timestamptz not null default now()
);
create table public.creator_profile_history (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 revision integer not null, document jsonb not null, actor_id uuid not null references auth.users(id), created_at timestamptz not null default now(),
 unique(organization_id,revision)
);
create index creator_history_actor on public.creator_profile_history(actor_id);
alter table public.workspace_experiences enable row level security;
alter table public.creator_profiles enable row level security;
alter table public.creator_profile_history enable row level security;
create policy experience_member_read on public.workspace_experiences for select to authenticated using(private.is_member(organization_id));
create policy creator_owner_read on public.creator_profiles for select to authenticated using(private.is_owner(organization_id));
create policy creator_history_owner_read on public.creator_profile_history for select to authenticated using(private.is_owner(organization_id));
revoke all on public.workspace_experiences,public.creator_profiles,public.creator_profile_history from public,anon,authenticated;
grant select on public.workspace_experiences,public.creator_profiles,public.creator_profile_history to authenticated;

create function private.configure_workspace_experience(org uuid,kind text,expected_revision integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare current_revision integer; result public.workspace_experiences;
begin
 if auth.uid() is null or not private.is_owner(org) then raise exception 'Workspace owner access required';end if;
 if kind is null or kind not in ('business','creator','agency') then raise exception 'Choose Business, Creator or Agency. Platform administrator is not a selectable role';end if;
 perform 1 from public.organizations where id=org for update;
 select e.revision into current_revision from public.workspace_experiences e where organization_id=org;
 if coalesce(current_revision,0) is distinct from expected_revision then raise exception 'Workspace experience changed. Reload before saving';end if;
 insert into public.workspace_experiences(organization_id,kind,revision) values(org,kind,1)
 on conflict(organization_id) do update set kind=excluded.kind,revision=workspace_experiences.revision+1,updated_at=now() returning * into result;
 insert into public.audit_events(organization_id,entity_type,entity_id,action,changed_fields,actor_id) values(org,'workspace_experience',org,'configure',array['kind'],auth.uid());
 return to_jsonb(result);
end;$$;
revoke all on function private.configure_workspace_experience(uuid,text,integer) from public,anon,authenticated;
grant execute on function private.configure_workspace_experience(uuid,text,integer) to authenticated;
create function public.configure_workspace_experience(org uuid,kind text,expected_revision integer) returns jsonb
language sql security invoker set search_path='' as $$ select private.configure_workspace_experience(org,kind,expected_revision);$$;
revoke all on function public.configure_workspace_experience(uuid,text,integer) from public,anon;
grant execute on function public.configure_workspace_experience(uuid,text,integer) to authenticated;

create function public.create_typed_workspace(workspace_name text,kind text) returns uuid language plpgsql security invoker set search_path='' as $$
declare org uuid;
begin
 if auth.uid() is null then raise exception 'Sign in before creating a workspace';end if;
 if kind is null or kind not in ('business','creator','agency') then raise exception 'Invalid workspace experience';end if;
 org:=public.create_organization(workspace_name);
 perform private.configure_workspace_experience(org,kind,0);
 return org;
end;$$;
revoke all on function public.create_typed_workspace(text,text) from public,anon;
grant execute on function public.create_typed_workspace(text,text) to authenticated;

create function private.validate_creator_profile(d jsonb) returns void language plpgsql set search_path='' as $$
declare k text;value text;n numeric;link jsonb;
begin
 if d is null or jsonb_typeof(d)<>'object' or octet_length(d::text)>150000 then raise exception 'Invalid creator profile';end if;
 if not d ?& array['display_name','creator_name','bio','region','disciplines','skills','experience','current_projects','aspirations','collaborators','dream_brands','contact_preferences','pricing_notes','challenge','next_milestone','weekly_progress','visibility','claims_status','availability','work_mode','website','portfolio_links','monthly_income_goal_cents','weekly_hours','milestone_due_on','milestone_status'] or exists(select 1 from jsonb_object_keys(d) as fields(key) where not key=any(array['display_name','creator_name','bio','region','disciplines','skills','experience','current_projects','aspirations','collaborators','dream_brands','contact_preferences','pricing_notes','challenge','next_milestone','weekly_progress','visibility','claims_status','availability','work_mode','website','portfolio_links','monthly_income_goal_cents','weekly_hours','milestone_due_on','milestone_status'])) then raise exception 'Unknown or missing profile fields';end if;
 if jsonb_typeof(d->'display_name') is distinct from 'string' or char_length(d->>'display_name')>160 then raise exception 'Invalid display_name';end if;
 if jsonb_typeof(d->'creator_name') is distinct from 'string' or char_length(d->>'creator_name')>160 then raise exception 'Invalid creator_name';end if;
 if jsonb_typeof(d->'bio') is distinct from 'string' or char_length(d->>'bio')>2000 then raise exception 'Invalid bio';end if;
 if jsonb_typeof(d->'region') is distinct from 'string' or char_length(d->>'region')>160 then raise exception 'Invalid region';end if;
 if jsonb_typeof(d->'disciplines') is distinct from 'string' or char_length(d->>'disciplines')>1000 then raise exception 'Invalid disciplines';end if;
 if jsonb_typeof(d->'skills') is distinct from 'string' or char_length(d->>'skills')>2000 then raise exception 'Invalid skills';end if;
 if jsonb_typeof(d->'experience') is distinct from 'string' or char_length(d->>'experience')>2000 then raise exception 'Invalid experience';end if;
 if jsonb_typeof(d->'current_projects') is distinct from 'string' or char_length(d->>'current_projects')>2000 then raise exception 'Invalid current_projects';end if;
 if jsonb_typeof(d->'aspirations') is distinct from 'string' or char_length(d->>'aspirations')>2000 then raise exception 'Invalid aspirations';end if;
 if jsonb_typeof(d->'collaborators') is distinct from 'string' or char_length(d->>'collaborators')>1000 then raise exception 'Invalid collaborators';end if;
 if jsonb_typeof(d->'dream_brands') is distinct from 'string' or char_length(d->>'dream_brands')>1000 then raise exception 'Invalid dream_brands';end if;
 if jsonb_typeof(d->'contact_preferences') is distinct from 'string' or char_length(d->>'contact_preferences')>1000 then raise exception 'Invalid contact_preferences';end if;
 if jsonb_typeof(d->'pricing_notes') is distinct from 'string' or char_length(d->>'pricing_notes')>2000 then raise exception 'Invalid pricing_notes';end if;
 if jsonb_typeof(d->'challenge') is distinct from 'string' or char_length(d->>'challenge')>2000 then raise exception 'Invalid challenge';end if;
 if jsonb_typeof(d->'next_milestone') is distinct from 'string' or char_length(d->>'next_milestone')>2000 then raise exception 'Invalid next_milestone';end if;
 if jsonb_typeof(d->'weekly_progress') is distinct from 'string' or char_length(d->>'weekly_progress')>2000 then raise exception 'Invalid weekly_progress';end if;
 if char_length(trim(d->>'display_name'))<2 then raise exception 'Enter your display name';end if;
 if d->'visibility' is distinct from '"private"'::jsonb or d->'claims_status' is distinct from '"self_reported"'::jsonb then raise exception 'Profiles are private drafts with self-reported claims';end if;
 if not coalesce(d->>'availability' in ('unspecified','available','limited','unavailable') and d->>'work_mode' in ('unspecified','remote','in_person','hybrid') and d->>'milestone_status' in ('planned','in_progress','completed'),false) then raise exception 'Invalid profile options';end if;
 foreach k in array array['monthly_income_goal_cents','weekly_hours'] loop
  if d->k is distinct from 'null'::jsonb then
   if jsonb_typeof(d->k) is distinct from 'number' then raise exception 'Invalid goal value';end if;
   n:=(d->>k)::numeric;
   if n<0 or (k='weekly_hours' and n>168) or (k='monthly_income_goal_cents' and (n>100000000 or n<>trunc(n))) then raise exception 'Invalid goal value';end if;
  end if;
 end loop;
 if jsonb_typeof(d->'milestone_due_on') is distinct from 'string' then raise exception 'Invalid milestone date';end if;
 if d->>'milestone_due_on'<>'' then
  if d->>'milestone_due_on' !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Use an ISO milestone date';end if;
  perform (d->>'milestone_due_on')::date;
 end if;
 if d->>'milestone_status'<>'planned' and char_length(trim(d->>'next_milestone'))<10 then raise exception 'Describe the milestone before tracking progress';end if;
 if jsonb_typeof(d->'portfolio_links') is distinct from 'array' or jsonb_array_length(d->'portfolio_links')>10 then raise exception 'Use at most ten portfolio links';end if;
 if exists(select 1 from jsonb_array_elements(d->'portfolio_links') as links(item) where jsonb_typeof(item) is distinct from 'string') then raise exception 'Portfolio links must be text URLs';end if;
 for link in select item from jsonb_array_elements(d->'portfolio_links') as links(item) union all select d->'website' loop
  if link is distinct from 'null'::jsonb then
   if jsonb_typeof(link) is distinct from 'string' then raise exception 'Invalid professional link';end if;
   value:=link#>>'{}';
   if char_length(value)>2048 or value !~* '^https?://[^[:space:]@/]+[^[:space:]]*$' then raise exception 'Use HTTP links without credentials';end if;
  end if;
 end loop;
end;$$;
revoke all on function private.validate_creator_profile(jsonb) from public,anon,authenticated;

create function private.save_creator_profile(org uuid,document jsonb,expected_revision integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare current_revision integer;result public.creator_profiles;
begin
 if auth.uid() is null or not private.is_owner(org) then raise exception 'Only this workspace owner may manage the creator profile';end if;
 perform 1 from public.organizations where id=org for update;
 if not exists(select 1 from public.workspace_experiences e where e.organization_id=org and e.kind='creator') then raise exception 'Choose the Creator workspace experience before saving a profile';end if;
 perform private.validate_creator_profile(document);
 select p.revision into current_revision from public.creator_profiles p where organization_id=org;
 if coalesce(current_revision,0) is distinct from expected_revision then raise exception 'Creator profile changed. Reload before saving';end if;
 insert into public.creator_profiles(organization_id,document,revision) values(org,document,1)
 on conflict(organization_id) do update set document=excluded.document,revision=creator_profiles.revision+1,updated_at=now() returning * into result;
 insert into public.creator_profile_history(organization_id,revision,document,actor_id) values(org,result.revision,result.document,auth.uid());
 insert into public.audit_events(organization_id,entity_type,entity_id,action,changed_fields,actor_id) values(org,'creator_profile',org,'save',array['document'],auth.uid());
 return to_jsonb(result);
end;$$;
revoke all on function private.save_creator_profile(uuid,jsonb,integer) from public,anon,authenticated;
grant execute on function private.save_creator_profile(uuid,jsonb,integer) to authenticated;
create function public.save_creator_profile(org uuid,document jsonb,expected_revision integer) returns jsonb
language sql security invoker set search_path='' as $$ select private.save_creator_profile(org,document,expected_revision);$$;
revoke all on function public.save_creator_profile(uuid,jsonb,integer) from public,anon;
grant execute on function public.save_creator_profile(uuid,jsonb,integer) to authenticated;
commit;
