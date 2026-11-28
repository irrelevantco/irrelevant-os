begin;
-- Internal commercial research is owner-only until client-sharing roles are implemented.
create table public.business_audits (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 lead_id uuid not null, document jsonb not null, revision integer not null default 1 check(revision>0),
 approved_at timestamptz, approved_by uuid references auth.users(id), approved_revision integer, approved_snapshot jsonb,
 created_by uuid not null references auth.users(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(organization_id,lead_id) references public.leads(organization_id,id),
 unique(organization_id,id), unique(organization_id,lead_id),
 check((approved_at is null and approved_by is null and approved_revision is null and approved_snapshot is null) or
       (approved_at is not null and approved_by is not null and approved_revision=revision and approved_snapshot is not null))
);
create table public.business_pain_points (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 lead_id uuid not null, audit_id uuid, industry text not null, document jsonb not null,
 revision integer not null default 1 check(revision>0), created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(organization_id,lead_id) references public.leads(organization_id,id),
 foreign key(organization_id,audit_id) references public.business_audits(organization_id,id), unique(organization_id,id)
);
create index pain_points_org_lead on public.business_pain_points(organization_id,lead_id);
create index pain_points_org_updated on public.business_pain_points(organization_id,updated_at desc);
create index pain_points_org_audit on public.business_pain_points(organization_id,audit_id);
create index pain_points_created_by on public.business_pain_points(created_by);
create index business_audits_org_updated on public.business_audits(organization_id,updated_at desc);
create index business_audits_created_by on public.business_audits(created_by);
create index business_audits_approved_by on public.business_audits(approved_by);
create table public.business_insight_history (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 entity_type text not null check(entity_type in ('audit','pain_point')), entity_id uuid not null,
 revision integer not null, action text not null, document jsonb not null,
 actor_id uuid not null references auth.users(id), created_at timestamptz not null default now()
);
create index insight_history_org_entity on public.business_insight_history(organization_id,entity_id,created_at desc);
create index insight_history_actor on public.business_insight_history(actor_id);
alter table public.business_audits enable row level security;
alter table public.business_pain_points enable row level security;
alter table public.business_insight_history enable row level security;
create policy business_audits_owner_read on public.business_audits for select to authenticated using(private.is_owner(organization_id));
create policy business_pain_owner_read on public.business_pain_points for select to authenticated using(private.is_owner(organization_id));
create policy business_history_owner_read on public.business_insight_history for select to authenticated using(private.is_owner(organization_id));
revoke all on public.business_audits,public.business_pain_points,public.business_insight_history from public,anon,authenticated;
grant select on public.business_audits,public.business_pain_points,public.business_insight_history to authenticated;
create trigger business_audits_activity after insert or update on public.business_audits for each row execute function private.log_change();
create trigger business_pain_activity after insert or update on public.business_pain_points for each row execute function private.log_change();

create function private.validate_business_insight(d jsonb, kind text) returns void language plpgsql set search_path='' as $$
declare s jsonb; k text; n numeric; low_n numeric; high_n numeric;
 categories text[]:=array['Revenue','Expenses','Workforce','Operations','Ownership and Infrastructure'];
begin
 if d is null or jsonb_typeof(d)<>'object' or octet_length(d::text)>300000 then raise exception 'Invalid research document';end if;
 -- Text and money limits also apply to callers using the Data API directly.
 for k in select jsonb_object_keys(d) loop
  if kind='audit' and not k=any(array['summary','interview_notes','recommended_package','setup_fee_cents','monthly_fee_cents','pricing_notes','sections']) then raise exception 'Unknown audit field';end if;
  if kind='pain' and not k=any(array['problem','theme','category','region','business_size','frequency','current_solution','monthly_spend_cents','willingness_to_pay_cents','impact_low_cents','impact_high_cents','assumptions','requested_features','sales_outcome','implementation_outcome','reported_on','evidence_note','reported_by_business','aggregate_authorized']) then raise exception 'Unknown pain-point field';end if;
 end loop;
 for k in select key from jsonb_each(d) where jsonb_typeof(value)='string' loop
  if char_length(d->>k)>6000 then raise exception 'Research text is too long';end if;
 end loop;
 foreach k in array array['setup_fee_cents','monthly_fee_cents','monthly_spend_cents','willingness_to_pay_cents','impact_low_cents','impact_high_cents'] loop
  if d ? k and d->k<>'null'::jsonb then
   if jsonb_typeof(d->k)<>'number' then raise exception 'Use integer cents';end if;
   n:=(d->>k)::numeric;if n<0 or n>100000000 or n<>trunc(n) then raise exception 'Invalid amount';end if;
  end if;
 end loop;
 if kind='audit' then
  if not d ?& array['summary','interview_notes','recommended_package','setup_fee_cents','monthly_fee_cents','pricing_notes','sections'] then raise exception 'Missing audit fields';end if;
  if jsonb_typeof(d->'sections') is distinct from 'array' or jsonb_array_length(d->'sections')<>5 then raise exception 'Assess all five categories';end if;
  if (select count(distinct value->>'category') from jsonb_array_elements(d->'sections'))<>5 then raise exception 'Assess each category once';end if;
  foreach k in array array['summary','interview_notes','recommended_package','pricing_notes'] loop
   if jsonb_typeof(d->k) is distinct from 'string' or char_length(d->>k)>(case k when 'interview_notes' then 6000 when 'summary' then 4000 when 'recommended_package' then 500 else 2000 end) then raise exception 'Missing or invalid audit text';end if;
  end loop;
  for s in select value from jsonb_array_elements(d->'sections') loop
   if not s ?& array['category','observation','recommendation','source_type','source_url','evidence_note','researched_on','verification','confidence','rating','priority','difficulty','service','impact_kind','impact_low_cents','impact_high_cents','assumptions'] then raise exception 'Missing finding fields';end if;
   if exists(select 1 from jsonb_object_keys(s) as fields(key) where not key=any(array['category','observation','recommendation','source_type','source_url','evidence_note','researched_on','verification','confidence','rating','priority','difficulty','service','impact_kind','impact_low_cents','impact_high_cents','assumptions'])) then raise exception 'Unknown finding field';end if;
   if not coalesce(s->>'category'=any(categories),false) then raise exception 'Unknown audit category';end if;
   if not coalesce(s->>'verification' in ('unverified','verified','rejected') and s->>'confidence' in ('unknown','low','medium','high') and s->>'source_type' in ('public_source','owner_interview') and s->>'priority' in ('high','medium','low') and s->>'difficulty' in ('simple','moderate','complex') and s->>'impact_kind' in ('not_estimated','potential_revenue','potential_savings'),false) then raise exception 'Invalid finding options';end if;
   foreach k in array array['observation','recommendation','evidence_note','researched_on','service','assumptions'] loop
    if jsonb_typeof(s->k) is distinct from 'string' or char_length(s->>k)>(case k when 'service' then 500 when 'evidence_note' then 2000 when 'assumptions' then 2000 when 'researched_on' then 10 else 3000 end) then raise exception 'Invalid finding text';end if;
   end loop;
   if nullif(s->>'researched_on','') is not null and s->>'researched_on' !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Use an ISO research date';end if;
   if nullif(s->>'researched_on','') is not null and (s->>'researched_on')::date>current_date then raise exception 'Research date cannot be in the future';end if;
   if nullif(s->>'source_url','') is not null and (char_length(s->>'source_url')>2048 or s->>'source_url' !~* '^https?://[^[:space:]@/]+[^[:space:]]*$') then raise exception 'Use a public HTTP source URL without credentials';end if;
   if s->'rating' is distinct from 'null'::jsonb then
    if jsonb_typeof(s->'rating') is distinct from 'number' then raise exception 'Invalid health rating';end if;
    n:=(s->>'rating')::numeric;if n<0 or n>4 or n<>trunc(n) then raise exception 'Health ratings are 0 to 4';end if;
   end if;
   if s->>'verification'='verified' and (char_length(trim(s->>'observation'))<1 or nullif(s->>'researched_on','') is null or s->>'confidence'='unknown' or
     (s->>'source_type'='public_source' and nullif(s->>'source_url','') is null) or (s->>'source_type'='owner_interview' and char_length(trim(s->>'evidence_note'))<10)) then raise exception 'Verified findings need evidence, confidence and a date';end if;
   foreach k in array array['impact_low_cents','impact_high_cents'] loop
    if s->k is distinct from 'null'::jsonb then
     if jsonb_typeof(s->k) is distinct from 'number' then raise exception 'Invalid estimate';end if;
     n:=(s->>k)::numeric;if n<0 or n>100000000 or n<>trunc(n) then raise exception 'Invalid estimate';end if;
    end if;
   end loop;
   low_n:=(s->>'impact_low_cents')::numeric;high_n:=(s->>'impact_high_cents')::numeric;
   if s->>'impact_kind'<>'not_estimated' or low_n is not null or high_n is not null then
    if low_n is null or high_n is null or high_n<low_n or char_length(trim(s->>'assumptions'))<10 or s->>'impact_kind'='not_estimated' then raise exception 'Estimates require a range, type and assumptions';end if;
   end if;
  end loop;
 elsif kind='pain' then
  if not d ?& array['problem','theme','category','region','business_size','frequency','current_solution','monthly_spend_cents','willingness_to_pay_cents','impact_low_cents','impact_high_cents','assumptions','requested_features','sales_outcome','implementation_outcome','reported_on','evidence_note','reported_by_business','aggregate_authorized'] then raise exception 'Missing pain-point fields';end if;
  foreach k in array array['problem','region','business_size','current_solution','assumptions','requested_features','reported_on','evidence_note'] loop
   if jsonb_typeof(d->k) is distinct from 'string' or char_length(d->>k)>(case k when 'problem' then 3000 when 'region' then 160 when 'business_size' then 100 when 'reported_on' then 10 else 2000 end) then raise exception 'Invalid pain-point text';end if;
  end loop;
  if not coalesce(d->>'category'=any(categories),false) or char_length(trim(d->>'problem'))<10 or char_length(trim(d->>'region'))<2 or char_length(trim(d->>'evidence_note'))<10 or d->'reported_by_business' is distinct from 'true'::jsonb or jsonb_typeof(d->'aggregate_authorized') is distinct from 'boolean' then raise exception 'Record a business-reported problem and its evidence';end if;
  if not coalesce(d->>'theme' in ('missed_inquiries','digital_presence','manual_admin','scheduling','recruitment','software_costs','ownership_access','other') and d->>'frequency' in ('unknown','daily','weekly','monthly','occasional') and d->>'sales_outcome' in ('not_discussed','follow_up','proposal_requested','won','lost') and d->>'implementation_outcome' in ('not_started','in_progress','implemented','deferred'),false) then raise exception 'Invalid pain-point options';end if;
  if coalesce(d->>'reported_on','') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Use an ISO reported date';end if;
  if nullif(d->>'reported_on','') is null or (d->>'reported_on')::date>current_date then raise exception 'Use the date the problem was reported';end if;
  low_n:=(d->>'impact_low_cents')::numeric;high_n:=(d->>'impact_high_cents')::numeric;
  if low_n is not null or high_n is not null then
   if low_n is null or high_n is null or high_n<low_n or char_length(trim(d->>'assumptions'))<10 then raise exception 'Estimates need a complete range and assumptions';end if;
  end if;
 else raise exception 'Unknown research document';end if;
end;$$;
revoke all on function private.validate_business_insight(jsonb,text) from public,anon,authenticated;

-- Narrow write capability: fixed search path, current caller and owner check on every operation.
create function private.business_audit_command(org uuid,payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.business_audits;p public.business_pain_points;l public.leads;b public.businesses;
 op text:=payload->>'op';d jsonb:=payload->'document';identifier uuid;event_kind text;result jsonb;
begin
 if auth.uid() is null or not private.is_owner(org) then raise exception 'Only this organization owner may manage business insights';end if;
 if op='create_audit' then
  select * into l from public.leads where organization_id=org and id=(payload->>'lead_id')::uuid and deleted_at is null for update;
  if not found then raise exception 'Choose an active lead in this organization';end if;
  perform private.validate_business_insight(d,'audit');
  insert into public.business_audits(organization_id,lead_id,document,created_by) values(org,l.id,d,auth.uid()) on conflict(organization_id,lead_id) do nothing returning * into a;
  if not found then select * into a from public.business_audits where organization_id=org and lead_id=l.id;return to_jsonb(a);end if;
  identifier:=a.id;event_kind:='audit';result:=to_jsonb(a);
 elsif op in ('save_audit','approve_audit') then
  select * into a from public.business_audits where organization_id=org and id=(payload->>'id')::uuid;
  if not found then raise exception 'Audit not found in this organization';end if;
  -- Use the same lead-before-audit lock order as create_audit and CRM mutations.
  select * into l from public.leads where organization_id=org and id=a.lead_id and deleted_at is null for update;
  if not found then raise exception 'This lead is no longer active';end if;
  select * into a from public.business_audits where organization_id=org and id=(payload->>'id')::uuid for update;
  if a.revision is distinct from (payload->>'expected_revision')::integer then raise exception 'Audit changed. Reload before saving or approving';end if;
  if op='save_audit' then
   perform private.validate_business_insight(d,'audit');
   update public.business_audits set document=d,revision=revision+1,approved_at=null,approved_by=null,approved_revision=null,approved_snapshot=null,updated_at=now() where id=a.id returning * into a;
  else
   if payload->'reviewed' is distinct from 'true'::jsonb then raise exception 'Review and explicitly approve this report';end if;
   perform private.validate_business_insight(a.document,'audit');
   if char_length(trim(a.document->>'summary'))<1 or not exists(select 1 from jsonb_array_elements(a.document->'sections') s where s->>'verification'='verified') then raise exception 'Add a summary and at least one verified, sourced finding';end if;
   select * into b from public.businesses where organization_id=org and id=l.business_id;
   update public.business_audits set approved_at=now(),approved_by=auth.uid(),approved_revision=revision,
    approved_snapshot=jsonb_build_object('business',jsonb_build_object('name',b.name,'industry',b.industry,'location',b.location,'website',b.website),'document',document-'interview_notes','revision',revision,'approved_at',now()),updated_at=now() where id=a.id returning * into a;
  end if;
  identifier:=a.id;event_kind:='audit';result:=to_jsonb(a);
 elsif op='save_pain_point' then
  perform private.validate_business_insight(d,'pain');
  if nullif(payload->>'id','') is not null then
   select * into p from public.business_pain_points where organization_id=org and id=(payload->>'id')::uuid;
   if not found or p.revision is distinct from (payload->>'expected_revision')::integer then raise exception 'Pain point changed or is unavailable. Reload first';end if;
   select * into l from public.leads where organization_id=org and id=p.lead_id and deleted_at is null for update;
  else
   select * into l from public.leads where organization_id=org and id=(payload->>'lead_id')::uuid and deleted_at is null for update;
  end if;
  if not found then raise exception 'Choose an active lead in this organization';end if;
  if p.id is not null then
   select * into p from public.business_pain_points where organization_id=org and id=(payload->>'id')::uuid for update;
   if p.revision is distinct from (payload->>'expected_revision')::integer then raise exception 'Pain point changed or is unavailable. Reload first';end if;
  end if;
  select * into b from public.businesses where organization_id=org and id=l.business_id;
  if nullif(payload->>'audit_id','') is not null and not exists(select 1 from public.business_audits where organization_id=org and id=(payload->>'audit_id')::uuid and lead_id=l.id) then raise exception 'Audit must belong to this lead';end if;
  if p.id is null then
   insert into public.business_pain_points(organization_id,lead_id,audit_id,industry,document,created_by) values(org,l.id,nullif(payload->>'audit_id','')::uuid,b.industry,d,auth.uid()) returning * into p;
  else update public.business_pain_points set document=d,revision=revision+1,updated_at=now() where id=p.id returning * into p;end if;
  identifier:=p.id;event_kind:='pain_point';result:=to_jsonb(p);
 else raise exception 'Unknown business insight operation';end if;
 insert into public.business_insight_history(organization_id,entity_type,entity_id,revision,action,document,actor_id)
 values(org,event_kind,identifier,(result->>'revision')::integer,op,result,auth.uid());
 return result;
end;$$;
revoke all on function private.business_audit_command(uuid,jsonb) from public,anon,authenticated;
grant execute on function private.business_audit_command(uuid,jsonb) to authenticated;
create function public.business_audit_command(org uuid,payload jsonb) returns jsonb language sql security invoker set search_path='' as $$ select private.business_audit_command(org,payload); $$;
revoke all on function public.business_audit_command(uuid,jsonb) from public,anon;
grant execute on function public.business_audit_command(uuid,jsonb) to authenticated;

create function public.business_insight_summary(org uuid) returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 if not private.is_owner(org) then raise exception 'Owner access required';end if;
 return jsonb_build_object(
  'audits',(select count(*) from public.business_audits a join public.leads l on l.id=a.lead_id and l.organization_id=org where a.organization_id=org and l.deleted_at is null),
  'approved',(select count(*) from public.business_audits a join public.leads l on l.id=a.lead_id and l.organization_id=org where a.organization_id=org and l.deleted_at is null and a.approved_revision=a.revision),
  'pain_points',(select count(*) from public.business_pain_points p join public.leads l on l.id=p.lead_id and l.organization_id=org where p.organization_id=org and l.deleted_at is null),
  'authorized_businesses',(select count(distinct p.lead_id) from public.business_pain_points p join public.leads l on l.id=p.lead_id and l.organization_id=org where p.organization_id=org and l.deleted_at is null and p.document->>'aggregate_authorized'='true'),
  'demand',coalesce((select jsonb_agg(to_jsonb(t)) from (
   select p.document->>'theme' theme,p.document->>'category' category,p.industry,p.document->>'region' region,count(distinct p.lead_id) businesses,count(*) reports
   from public.business_pain_points p join public.leads l on l.id=p.lead_id and l.organization_id=org
   where p.organization_id=org and l.deleted_at is null and p.document->>'aggregate_authorized'='true'
   group by p.document->>'theme',p.document->>'category',p.industry,p.document->>'region' order by count(distinct p.lead_id) desc,1,2,3,4 limit 30) t),'[]'::jsonb));
end;$$;
revoke all on function public.business_insight_summary(uuid) from public,anon;
grant execute on function public.business_insight_summary(uuid) to authenticated;
commit;
