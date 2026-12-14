begin;
create table public.agent_memory (
 organization_id uuid primary key references public.organizations(id),
 asset jsonb not null check(jsonb_typeof(asset)='object'),
 revision integer not null default 1 check(revision>0),
 updated_by uuid references auth.users(id), updated_at timestamptz not null default now()
);
alter table public.agent_memory enable row level security;
revoke all on public.agent_memory from public,anon,authenticated;
grant select on public.agent_memory to authenticated;
create policy owner_read on public.agent_memory for select to authenticated using ((select private.is_owner(organization_id)));
create function private.directive_default() returns jsonb language sql immutable set search_path='' as $$select '{"body": "1. **Target Market & Geography:** Prioritize local businesses in Erie, PA and surrounding Erie County communities (trades, home services, restaurants/cafes, local retail, clinics, and independent service providers) that have an active website URL and public phone or email.\n2. **3-Point Website Red-Flag Criteria:** Score and highlight leads exhibiting:\n  - Missing or buried mobile phone/call-to-action on smaller screens\n  - Outdated visual presentation, weak Google Business link flow, or missing recent local work photos\n  - Slow/broken contact path or lack of short-form video showcasing real staff/work\n3. **Core Offer Rule (Free 15-Min Spotlight Video):** Pitch a no-cost 15-minute on-site Spotlight video to earn trust first. Never pre-produce a Spotlight video before the prospect replies or agrees to a call/visit.\n4. **Daily Cadence & Anti-Spam Cap:** Maximum 25 approved 1-to-1 Gmail drafts per morning (8\u20139 AM batch). Every sent email requires explicit per-card human approval and automatically schedules a follow-up phone call for the next business day (America/New_York, skipping Sunday).\n5. **Data & Safety Boundaries:** One unified CRM (no duplicate lead tables); always deduplicate CSV/Playbook imports by canonical domain or normalized name + location; never run legacy 7-day automated drip campaigns.", "locations": ["Erie PA", "Erie County PA", "Millcreek PA", "Harborcreek PA", "Fairview PA", "Girard PA", "North East PA", "Edinboro PA", "Corry PA", "Waterford PA", "Union City PA"], "industries": ["roof", "plumb", "electrical", "contractor", "cleaning", "home service", "restaurant", "cafe", "retail", "clinic", "landscap", "independent service"], "mode": "manual", "daily_limit": 25, "revision": 1, "audit_checks": ["Review needed: on a phone, can a visitor find the phone number and main call-to-action?", "Review needed: check presentation, Google Business links and recent local work photos.", "Review needed: test the contact path and look for short-form video of real staff or work."]}'::jsonb;$$;
revoke all on function private.directive_default() from public,anon,authenticated;
insert into public.agent_memory(organization_id,asset) select id,private.directive_default() from public.organizations on conflict do nothing;

create function public.directive_control(org uuid,payload jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare op text:=coalesce(payload->>'op','context');m public.agent_memory;j public.agent_jobs;l public.leads;b public.businesses;r public.growth_reviews;d public.outreach_drafts;remaining integer;added integer:=0;day date:=(now() at time zone 'America/New_York')::date;v jsonb;
begin
 perform private.agent_authorize(org);
 perform pg_advisory_xact_lock(hashtextextended('agent:'||org::text,0));
 insert into public.agent_memory(organization_id,asset) values(org,private.directive_default()) on conflict do nothing;
 select * into m from public.agent_memory where organization_id=org for update;
 if op='memory' then return jsonb_build_object('memory',m.asset);end if;
 if op='save' then
  v:=payload->'memory';
  if (v->>'revision')::integer is distinct from m.revision then raise exception 'Memory changed. Reload before saving.';end if;
  if not coalesce(char_length(btrim(v->>'body')) between 1 and 12000 and jsonb_array_length(v->'locations') between 1 and 24 and jsonb_array_length(v->'industries') between 1 and 24 and v->>'mode' in ('manual','automatic_preparation') and (v->>'daily_limit')::integer between 1 and 25,false) then raise exception 'Invalid directive asset';end if;
  if exists(select 1 from jsonb_array_elements((v->'locations')||(v->'industries')) x where jsonb_typeof(x)<>'string' or char_length(btrim(x#>>'{}')) not between 2 and 80) then raise exception 'Invalid directive filters';end if;
  if jsonb_array_length(coalesce(v->'audit_checks',private.directive_default()->'audit_checks'))<>3 or exists(select 1 from jsonb_array_elements(coalesce(v->'audit_checks',private.directive_default()->'audit_checks')) x where jsonb_typeof(x)<>'string' or char_length(btrim(x#>>'{}')) not between 1 and 1000) then raise exception 'Invalid audit checks';end if;
  update public.agent_memory set asset=jsonb_build_object('body',v->>'body','locations',v->'locations','industries',v->'industries','audit_checks',coalesce(v->'audit_checks',private.directive_default()->'audit_checks'),'mode',v->>'mode','daily_limit',(v->>'daily_limit')::integer,'revision',m.revision+1),revision=m.revision+1,updated_by=auth.uid(),updated_at=now() where organization_id=org returning * into m;
  insert into public.audit_events(organization_id,actor_id,entity_type,entity_id,action,changed_fields) values(org,auth.uid(),'agent_memory',org,'update',array['directives']);
  return m.asset;
 elsif op in ('prepare','auto_prepare') then
  if op='auto_prepare' and (m.asset->>'mode'<>'automatic_preparation' or extract(hour from now() at time zone 'America/New_York')<>8) then return jsonb_build_object('queued',0);end if;
  if coalesce((select paused from public.agent_settings where organization_id=org),true) then raise exception 'Resume preparation in Agent control first';end if;
  remaining:=greatest(0,least((m.asset->>'daily_limit')::integer,25)-(select count(*) from public.agent_jobs where organization_id=org and input->>'playbook_day'=day::text));
  remaining:=least(remaining,greatest(0,(select daily_job_limit from public.agent_settings where organization_id=org)-(select count(*) from public.agent_jobs where organization_id=org and created_at>=(day at time zone 'America/New_York'))));
  for l in select ll.* from public.leads ll join public.businesses bb on bb.organization_id=org and bb.id=ll.business_id
   where ll.organization_id=org and ll.deleted_at is null and ll.status in ('Discovered','Researching','Qualified','Ready for Outreach') and bb.website~'^https?://' and (coalesce(bb.email,'') ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or (coalesce(bb.phone,'') ~ '^[+0-9 () .-]+$' and char_length(regexp_replace(bb.phone,'[^0-9]','','g')) between 7 and 15))
    and not private.playbook_blocked(org,ll.id) and not exists(select 1 from public.contact_events where organization_id=org and lead_id=ll.id) and not exists(select 1 from public.email_deliveries where organization_id=org and lead_id=ll.id and status in ('sent','sending','unknown'))
    and not exists(select 1 from public.email_deliveries where organization_id=org and lead_id=ll.id and status in ('sent','sending','unknown'))
    and not exists(select 1 from public.agent_jobs where organization_id=org and lead_id=ll.id and input->>'playbook_day'=day::text)
   order by exists(select 1 from jsonb_array_elements_text(m.asset->'locations') area where regexp_replace(lower(bb.location),'[^a-z0-9]+',' ','g') like '%'||regexp_replace(lower(area),'[^a-z0-9]+',' ','g')||'%') desc,ll.research_priority nulls last,ll.id limit remaining
  loop
   insert into public.agent_jobs(organization_id,lead_id,kind,idempotency_key,input,reserved_credits) values(org,l.id,'research_audit','playbook:'||day||':'||l.id,jsonb_build_object('playbook',true,'playbook_day',day,'ai_provider','native','memory_revision',m.revision),0) on conflict do nothing;
   if found then added:=added+1;end if;
  end loop;
  return jsonb_build_object('queued',added);
 elsif op='claim' then
  if coalesce((select paused from public.agent_settings where organization_id=org),true) then return null;end if;
  update public.agent_jobs set status='failed',error='Native preparation lease expired; no automatic retry',lease_token=null,lease_until=null,updated_at=now() where organization_id=org and input->>'ai_provider'='native' and status='running' and lease_until<now();
  if exists(select 1 from public.agent_jobs where organization_id=org and input->>'playbook'='true' and status='running') then return null;end if;
  select jj.* into j from public.agent_jobs jj join public.leads ll on ll.organization_id=org and ll.id=jj.lead_id where jj.organization_id=org and jj.input->>'ai_provider'='native' and jj.input->>'playbook_day'=day::text and jj.status='queued' and ll.deleted_at is null and ll.status in ('Discovered','Researching','Qualified','Ready for Outreach') and not private.playbook_blocked(org,ll.id) and not exists(select 1 from public.contact_events where organization_id=org and lead_id=ll.id) and not exists(select 1 from public.email_deliveries where organization_id=org and lead_id=ll.id and status in ('sent','sending','unknown')) order by jj.created_at,jj.id for update of jj skip locked limit 1;
  if j.id is null then return null;end if;
  select bb.* into b from public.businesses bb join public.leads ll on ll.organization_id=org and ll.business_id=bb.id where bb.organization_id=org and ll.id=j.lead_id;
  select * into r from public.growth_reviews where organization_id=org and lead_id=j.lead_id;
  select * into d from public.outreach_drafts where organization_id=org and lead_id=j.lead_id;
  update public.agent_jobs set status='running',attempts=attempts+1,started_at=now(),lease_token=gen_random_uuid(),lease_until=now()+interval '3 minutes',snapshot=jsonb_build_object('review_revision',r.revision,'draft_updated_at',d.updated_at,'business_updated_at',b.updated_at),updated_at=now() where id=j.id returning * into j;
  return jsonb_build_object('job',j.id,'lease',j.lease_token,'name',b.name,'website',b.website,'memory',m.asset);
 elsif op<>'context' then raise exception 'Invalid directive operation';end if;
 return jsonb_build_object('memory',m.asset,'context',jsonb_build_object('day',day,
  'uncontacted',(select count(*) from public.leads ll join public.businesses bb on bb.organization_id=org and bb.id=ll.business_id where ll.organization_id=org and ll.deleted_at is null and ll.status in ('Discovered','Researching','Qualified','Ready for Outreach') and bb.website~'^https?://' and (coalesce(bb.email,'') ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or (coalesce(bb.phone,'') ~ '^[+0-9 () .-]+$' and char_length(regexp_replace(bb.phone,'[^0-9]','','g')) between 7 and 15)) and not private.playbook_blocked(org,ll.id) and not exists(select 1 from public.contact_events where organization_id=org and lead_id=ll.id) and not exists(select 1 from public.email_deliveries where organization_id=org and lead_id=ll.id and status in ('sent','sending','unknown'))),
  'due',(select count(*) from public.leads ll where ll.organization_id=org and ll.deleted_at is null and ll.follow_up_date<=day and ll.status not in ('Won','Lost','Suppressed') and not private.playbook_blocked(org,ll.id)),
  'ready',jsonb_array_length(public.playbook_control(org,jsonb_build_object('op','state'))->'cards'),
  'job_allowance',greatest(0,coalesce((select daily_job_limit from public.agent_settings where organization_id=org),0)-(select count(*) from public.agent_jobs where organization_id=org and created_at>=(day at time zone 'America/New_York'))),
  'sent_today',(select count(*) from public.email_deliveries where organization_id=org and started_at>=(day at time zone 'America/New_York')),
  'candidates',coalesce((select jsonb_agg(x.doc) from (
   select jsonb_build_object('id',ll.id,'name',bb.name,'industry',bb.industry,'location',bb.location,'website',bb.website,'email',bb.email,'phone',bb.phone,
    'verified_observations',coalesce((select jsonb_agg(left(observation,1500)) from public.growth_review_points pp join public.growth_reviews rr on rr.organization_id=org and rr.id=pp.review_id where rr.lead_id=ll.id and pp.organization_id=org and pp.verification_status='verified' and pp.source_url is not null),'[]'::jsonb)) doc
   from public.leads ll join public.businesses bb on bb.organization_id=org and bb.id=ll.business_id where ll.organization_id=org and ll.deleted_at is null and ll.status in ('Discovered','Researching','Qualified','Ready for Outreach') and bb.website~'^https?://' and (coalesce(bb.email,'') ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or (coalesce(bb.phone,'') ~ '^[+0-9 () .-]+$' and char_length(regexp_replace(bb.phone,'[^0-9]','','g')) between 7 and 15)) and not private.playbook_blocked(org,ll.id) and not exists(select 1 from public.contact_events where organization_id=org and lead_id=ll.id) and not exists(select 1 from public.email_deliveries where organization_id=org and lead_id=ll.id and status in ('sent','sending','unknown'))
   order by exists(select 1 from jsonb_array_elements_text(m.asset->'locations') area where regexp_replace(lower(bb.location),'[^a-z0-9]+',' ','g') like '%'||regexp_replace(lower(area),'[^a-z0-9]+',' ','g')||'%') desc,ll.research_priority nulls last,ll.id limit 200
  )x),'[]'::jsonb)));
end $$;
revoke all on function public.directive_control(uuid,jsonb) from public,anon;
grant execute on function public.directive_control(uuid,jsonb) to authenticated;
-- Keep local workers away from native template jobs, and serialize the daily
-- manual dispatch allowance under the existing organization/mailbox locks.
do $$declare definition text;begin
 definition:=pg_get_functiondef('public.playbook_control(uuid,jsonb)'::regprocedure);
 if position('input->>''playbook_day''=day and status=''queued''' in definition)=0 then raise exception 'Review Playbook claim before installing directives';end if;
 definition:=replace(definition,'input->>''playbook_day''=day and status=''queued''','input->>''playbook_day''=day and coalesce(input->>''ai_provider'','''')<>''native'' and status=''queued''');execute definition;
 definition:=pg_get_functiondef('private.engine_claim_manual(uuid,jsonb)'::regprocedure);
 if position('select * into d from public.email_deliveries' in definition)=0 then raise exception 'Review dispatch claim before installing directive cap';end if;
 definition:=replace(definition,'select * into d from public.email_deliveries','if (select count(*) from public.email_deliveries where organization_id=org and started_at>=((transaction_timestamp() at time zone ''America/New_York'')::date at time zone ''America/New_York''))>=least(25,coalesce((select (asset->>''daily_limit'')::integer from public.agent_memory where organization_id=org),25)) then raise exception ''Daily approved-message allowance reached'';end if; select * into d from public.email_deliveries');execute definition;
end $$;
commit;
