begin;
-- Existing CRM, evidence, drafts, jobs and notes remain the only record stores.
alter table public.outreach_drafts add column email_subject text not null default 'A free 15-minute Spotlight for your business?'
 check(char_length(email_subject) between 1 and 160 and email_subject !~ E'[\r\n]');
create function private.playbook_note(body text) returns jsonb language plpgsql immutable set search_path='' as $$
declare v jsonb;begin
 if left(body,11)<>'[Playbook] ' then return null;end if;v:=substring(body from 12)::jsonb;
 if jsonb_typeof(v)<>'object' or coalesce(v->>'day','') !~ '^\d{4}-\d{2}-\d{2}$' or v->>'kind' not in ('call','skip') then return null;end if;
 if v->>'kind'='call' and jsonb_typeof(v->'done') is distinct from 'boolean' then return null;end if;return v;
exception when others then return null;end $$;
create function private.playbook_blocked(org uuid,lead uuid) returns boolean language sql stable security definer set search_path='' as $$
 select private.agent_blocked(org,lead) or exists(select 1 from public.leads ll join public.businesses bb on bb.organization_id=org and bb.id=ll.business_id join public.suppressions ss on ss.organization_id=org and ss.to_email=lower(trim(bb.email)) where ll.organization_id=org and ll.id=lead);
$$;
revoke all on function private.playbook_blocked(uuid,uuid) from public,anon,authenticated;
revoke all on function private.playbook_note(text) from public,anon,authenticated;

-- Generic workers must not consume local-only Playbook requests on the host.
do $$ declare definition text;begin
 definition:=pg_get_functiondef('public.claim_agent_job(uuid)'::regprocedure);
 if position('status=''queued'' and run_after<=' in definition)=0 then raise exception 'Review agent claim predicate before installing Playbook';end if;
 definition:=replace(definition,'status=''queued'' and run_after<=','status=''queued'' and coalesce(input->>''playbook'',''false'')<>''true'' and run_after<=');
 execute definition;
end $$;

create function public.playbook_control(org uuid,payload jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare op text:=coalesce(payload->>'op','state'); day text:=(now() at time zone 'America/New_York')::date::text;
 s public.agent_settings;cfg public.agent_chat_settings;j public.agent_jobs;l public.leads;b public.businesses;
 r public.growth_reviews;d public.outreach_drafts;amount integer;queued integer:=0;last_note jsonb;
 page integer:=greatest(1,least(10000,coalesce((payload->>'call_page')::integer,1)));outcome text;body text;
begin
 perform private.agent_authorize(org);
 perform pg_advisory_xact_lock(hashtextextended('agent:'||org::text,0));
 select * into s from public.agent_settings where organization_id=org;
 select * into cfg from public.agent_chat_settings where organization_id=org and user_id=auth.uid();
 if op='prepare' then
  if s.id is null or s.paused then raise exception 'Resume preparation in Agent control first';end if;
  if cfg.provider is distinct from 'ollama' or coalesce(cfg.model,'')='' or cfg.model ~* '(:cloud|-cloud)$' then raise exception 'Choose an installed local Ollama model in iR Agent settings first';end if;
  update public.agent_jobs set status='cancelled',error='Previous Playbook day ended; no automatic retry',updated_at=now() where organization_id=org and input->>'playbook'='true' and input->>'playbook_day'<day and status='queued';
  select count(*) into amount from public.agent_jobs where organization_id=org and input->>'playbook_day'=day;
  amount:=least(25-amount,s.daily_job_limit-(select count(*) from public.agent_jobs where organization_id=org and created_at>=(day::date at time zone 'America/New_York')));
  for l in select ll.* from public.leads ll join public.businesses bb on bb.organization_id=ll.organization_id and bb.id=ll.business_id
    where ll.organization_id=org and ll.deleted_at is null and ll.status in ('Discovered','Researching','Qualified','Ready for Outreach')
      and bb.website ~ '^https?://' and not private.playbook_blocked(org,ll.id)
      and not exists(select 1 from public.contact_events where organization_id=org and lead_id=ll.id)
      and not exists(select 1 from public.email_deliveries where organization_id=org and lead_id=ll.id and status in ('sent','sending','unknown'))
      and not exists(select 1 from public.suppressions where organization_id=org and to_email=lower(trim(bb.email)))
      and not exists(select 1 from public.agent_jobs where organization_id=org and lead_id=ll.id and input->>'playbook_day'=day)
    order by ll.research_priority nulls last,ll.id limit greatest(0,amount)
  loop
   insert into public.agent_jobs(organization_id,lead_id,kind,idempotency_key,input,reserved_credits)
   values(org,l.id,'research_audit','playbook:'||day||':'||l.id,jsonb_build_object('playbook',true,'playbook_day',day,'ai_provider','ollama','ai_model',cfg.model),0)
   on conflict(organization_id,idempotency_key) do nothing;
   if found then queued:=queued+1;end if;
  end loop;
  return jsonb_build_object('queued',queued);
 elsif op='claim' then
  if s.id is null or s.paused or cfg.provider is distinct from 'ollama' or coalesce(cfg.model,'')='' or cfg.model ~* '(:cloud|-cloud)$' then return null;end if;
  update public.agent_jobs set status='failed',lease_token=null,lease_until=null,error='Playbook lease expired; no automatic model retry',updated_at=now()
    where organization_id=org and input->>'playbook'='true' and status='running' and lease_until<now();
  if exists(select 1 from public.agent_jobs where organization_id=org and input->>'playbook'='true' and status='running') then return null;end if;
  if (select count(*) from public.agent_jobs where organization_id=org and started_at>=(day::date at time zone 'America/New_York'))>=s.daily_job_limit then return null;end if;
  select * into j from public.agent_jobs where organization_id=org and input->>'playbook_day'=day and status='queued' order by created_at,id for update skip locked limit 1;
  if j.id is null then return null;end if;
  if not exists(select 1 from public.leads where organization_id=org and id=j.lead_id and deleted_at is null and status in ('Discovered','Researching','Qualified','Ready for Outreach')) or private.playbook_blocked(org,j.lead_id) or exists(select 1 from public.contact_events where organization_id=org and lead_id=j.lead_id) then
   update public.agent_jobs set status='cancelled',error='Lead was contacted or closed; no preparation',updated_at=now() where id=j.id;return null;
  end if;
  select * into r from public.growth_reviews where organization_id=org and lead_id=j.lead_id;
  select * into d from public.outreach_drafts where organization_id=org and lead_id=j.lead_id;
  select bb.* into b from public.businesses bb join public.leads ll on ll.organization_id=bb.organization_id and ll.business_id=bb.id where ll.organization_id=org and ll.id=j.lead_id;
  update public.agent_jobs set input=jsonb_set(input,'{ai_model}',to_jsonb(cfg.model)),status='running',attempts=attempts+1,started_at=now(),lease_token=gen_random_uuid(),lease_until=now()+interval '3 minutes',updated_at=now(),
   snapshot=jsonb_build_object('review_revision',r.revision,'draft_updated_at',d.updated_at,'business_updated_at',b.updated_at)
   where id=j.id returning * into j;
  return jsonb_build_object('job',to_jsonb(j),'business',jsonb_build_object('name',b.name,'website',b.website));
 elsif op='active' then
  return jsonb_build_object('active',exists(select 1 from public.agent_jobs j1 join public.leads ll on ll.organization_id=org and ll.id=j1.lead_id join public.businesses bb on bb.organization_id=org and bb.id=ll.business_id
    where j1.organization_id=org and j1.id=(payload->>'job')::uuid and j1.status='running' and j1.lease_token=(payload->>'lease')::uuid and j1.lease_until>now()
      and not coalesce(s.paused,true) and cfg.provider='ollama' and cfg.model=j1.input->>'ai_model' and not private.playbook_blocked(org,ll.id)
      and bb.updated_at=(j1.snapshot->>'business_updated_at')::timestamptz and ll.status in ('Discovered','Researching','Qualified','Ready for Outreach')
      and not exists(select 1 from public.contact_events where organization_id=org and lead_id=ll.id)));
 elsif op='finish' then
  select * into j from public.agent_jobs where organization_id=org and id=(payload->>'job')::uuid for update;
  if j.status is distinct from 'running' or j.lease_token is distinct from (payload->>'lease')::uuid or j.lease_until<=now() or coalesce(s.paused,true) then raise exception 'Playbook job changed, paused or expired';end if;
  if j.input->>'playbook' is distinct from 'true' then raise exception 'Not a Playbook job';end if;
  if payload->>'error' is null and not coalesce(jsonb_array_length(payload->'result'->'points')=3 and char_length(payload->'result'->>'email_draft') between 1 and 12000 and char_length(payload->'result'->>'email_subject') between 1 and 160 and octet_length((payload->'result')::text)<=95000,false) then raise exception 'Invalid Playbook proposal';end if;
  update public.agent_jobs set status=case when payload->>'error' is null then 'succeeded' else 'failed' end,result=payload->'result',error=left(payload->>'error',500),lease_token=null,lease_until=null,updated_at=now() where id=j.id;
  return jsonb_build_object('saved',true);
 elsif op in ('save','review','skip','call','check') then
  select * into l from public.leads where organization_id=org and id=(payload->>'lead_id')::uuid and deleted_at is null for update;
  if l.id is null then raise exception 'Lead not available';end if;
  if op='save' then
   if private.playbook_blocked(org,l.id) then raise exception 'Lead is closed or suppressed';end if;
   select * into r from public.growth_reviews where organization_id=org and lead_id=l.id for update;
   select * into d from public.outreach_drafts where organization_id=org and lead_id=l.id for update;
   if r.revision is distinct from (payload->>'review_revision')::integer or d.updated_at is distinct from (payload->>'draft_updated_at')::timestamptz then raise exception 'Card changed in another window. Reload before saving';end if;
   if payload->>'job_id' is not null and not exists(select 1 from public.agent_jobs where organization_id=org and id=(payload->>'job_id')::uuid and lead_id=l.id and status='succeeded' and snapshot->>'review_revision'=r.revision::text and (snapshot->>'draft_updated_at')::timestamptz=d.updated_at) then raise exception 'Prepared suggestion became stale; reload';end if;
   perform public.save_growth_review(org,l.id,r.revision,payload->'points','Free 15-minute Spotlight video; discuss permission and timing first');
   perform public.save_outreach_draft(org,l.id,payload->>'email_draft',payload->>'call_script',l.next_follow_up);
   update public.outreach_drafts set email_subject=payload->>'email_subject',updated_at=now() where organization_id=org and lead_id=l.id;
   update public.agent_jobs set approved_at=now(),approved_by=auth.uid() where organization_id=org and id=(payload->>'job_id')::uuid and lead_id=l.id;
   return jsonb_build_object('saved',true);
  elsif op='review' then
   select * into r from public.growth_reviews where organization_id=org and lead_id=l.id for update;
   if (select count(*) from public.growth_review_points where organization_id=org and review_id=r.id and verification_status='verified' and source_url is not null)<>3 then raise exception 'Review and verify all three source-backed points first';end if;
   perform public.approve_growth_review(org,l.id,(payload->>'review_revision')::integer);
   return jsonb_build_object('approved',true);
  elsif op='skip' then
   body:=jsonb_build_object('day',day,'kind','skip');
  else
   if exists(select 1 from public.lead_notes n where n.organization_id=org and n.lead_id=l.id and private.playbook_note(n.body)->>'request_key'=payload->>'request_key') then return jsonb_build_object('saved',true);end if;
   if l.status in ('Won','Lost','Suppressed') or private.playbook_blocked(org,l.id) then raise exception 'No follow-up for a closed or suppressed lead';end if;
   if op='check' then select private.playbook_note(n.body) into last_note from public.lead_notes n where n.organization_id=org and n.lead_id=l.id and private.playbook_note(n.body)->>'day'=day and private.playbook_note(n.body)->>'kind'='call' order by n.created_at desc,n.id desc limit 1; outcome:=last_note->>'outcome';end if;
   if op='call' then
    outcome:=payload->>'outcome';
    if outcome not in ('No Answer','Left Voicemail','Booked 15-Min Spotlight','Not Interested') or outcome is null then raise exception 'Choose a call outcome';end if;
    perform public.log_contact_event(org,l.id,'outbound_call',now(),'Operator recorded Playbook call outcome: '||outcome);
    update public.leads set next_follow_up=case when outcome in ('No Answer','Left Voicemail') then private.next_outreach_business_day(now()) else null end,
      status=case when outcome='Not Interested' then 'Lost'::public.pipeline_status when outcome='Booked 15-Min Spotlight' and status in ('Discovered','Researching','Qualified','Ready for Outreach','Contacted','Outreach Sent','Replied') then 'Replied'::public.pipeline_status else status end
      where organization_id=org and id=l.id;
    if outcome='Not Interested' then insert into public.suppressions(organization_id,to_email,reason) select org,lower(trim(bb.email)),'Operator recorded Not Interested; no further outreach' from public.businesses bb where bb.organization_id=org and bb.id=l.business_id and bb.email is not null and trim(bb.email)<>'' on conflict do nothing;end if;
   end if;
   body:=jsonb_build_object('day',day,'kind','call','done',case when op='call' then true else coalesce((payload->>'checked')::boolean,false) end,'outcome',outcome,'request_key',payload->>'request_key');
  end if;
  insert into public.lead_notes(organization_id,lead_id,body) values(org,l.id,'[Playbook] '||body::text);
  return jsonb_build_object('saved',true);
 elsif op<>'state' then raise exception 'Unknown Playbook operation';end if;

 return jsonb_build_object('day',day,'model',coalesce(cfg.model,''),'provider',coalesce(cfg.provider,'workspace'),'paused',coalesce(s.paused,true),
 'identity',jsonb_build_object('sender_name',coalesce(s.sender_name,''),'postal_address',coalesce(s.postal_address,'')),
 'jobs',(select jsonb_build_object('total',count(*),'queued',count(*) filter(where status='queued'),'running',count(*) filter(where status='running'),'succeeded',count(*) filter(where status='succeeded'),'failed',count(*) filter(where status in ('failed','cancelled'))) from public.agent_jobs where organization_id=org and input->>'playbook_day'=day),
 'cards',coalesce((select jsonb_agg(x.doc order by x.priority nulls last,x.lead_id) from (
   select ll.id lead_id,ll.research_priority priority,jsonb_build_object('lead_id',ll.id,'name',bb.name,'website',bb.website,'email',bb.email,
    'review_revision',rr.revision,'draft_updated_at',dd.updated_at,'job_id',case when proposal.active then jj.id else null end,'proposal',proposal.active,
    'points',case when proposal.active then jj.result->'points' else (select jsonb_agg(to_jsonb(pp) order by case pp.pillar when 'Digital Presence' then 1 when 'Social Presence' then 2 else 3 end) from public.growth_review_points pp where pp.organization_id=org and pp.review_id=rr.id) end,
    'email_subject',case when proposal.active then jj.result->>'email_subject' else dd.email_subject end,
    'email_draft',case when proposal.active then jj.result->>'email_draft' else dd.email_draft end,'call_script',dd.call_script) doc
   from public.leads ll join public.businesses bb on bb.organization_id=org and bb.id=ll.business_id join public.growth_reviews rr on rr.organization_id=org and rr.lead_id=ll.id join public.outreach_drafts dd on dd.organization_id=org and dd.lead_id=ll.id
   left join lateral (select * from public.agent_jobs j1 where j1.organization_id=org and j1.lead_id=ll.id and j1.input->>'playbook'='true' and j1.status='succeeded' and j1.approved_at is null order by j1.updated_at desc,j1.id limit 1) jj on true
   cross join lateral (select coalesce(jj.snapshot->>'review_revision'=rr.revision::text and (jj.snapshot->>'draft_updated_at')::timestamptz=dd.updated_at and (jj.snapshot->>'business_updated_at')::timestamptz=bb.updated_at,false) active) proposal
   where ll.organization_id=org and ll.deleted_at is null and ll.status in ('Discovered','Researching','Qualified','Ready for Outreach') and bb.website ~ '^https?://' and not private.playbook_blocked(org,ll.id)
    and not exists(select 1 from public.contact_events where organization_id=org and lead_id=ll.id)
    and not exists(select 1 from public.email_deliveries where organization_id=org and lead_id=ll.id and status in ('sent','sending','unknown'))
    and not exists(select 1 from public.suppressions where organization_id=org and to_email=lower(trim(bb.email)))
    and not exists(select 1 from public.lead_notes nn where nn.organization_id=org and nn.lead_id=ll.id and private.playbook_note(nn.body)->>'day'=day and private.playbook_note(nn.body)->>'kind'='skip')
    and (proposal.active or (dd.email_draft<>'' and (select count(*) from public.growth_review_points where organization_id=org and review_id=rr.id and observation<>'')=3))
   order by ll.research_priority nulls last,ll.id limit 25
 )x),'[]'::jsonb),
 'call_page',page,'calls_due',(select count(*) from public.leads ll where ll.organization_id=org and ll.deleted_at is null and ll.follow_up_date<=day::date and ll.status not in ('Won','Lost','Suppressed') and not private.playbook_blocked(org,ll.id)
   and coalesce((select (private.playbook_note(n.body)->>'done')::boolean from public.lead_notes n where n.organization_id=org and n.lead_id=ll.id and private.playbook_note(n.body)->>'day'=day and private.playbook_note(n.body)->>'kind'='call' order by n.created_at desc,n.id desc limit 1),false)=false),
 'call_total',(select count(*) from public.leads ll where ll.organization_id=org and ll.deleted_at is null and ((ll.follow_up_date<=day::date and ll.status not in ('Won','Lost','Suppressed') and not private.playbook_blocked(org,ll.id)) or exists(select 1 from public.lead_notes n where n.organization_id=org and n.lead_id=ll.id and private.playbook_note(n.body)->>'day'=day and private.playbook_note(n.body)->>'kind'='call'))),
 'calls',coalesce((select jsonb_agg(x.doc order by x.due nulls last,x.lead_id) from (
  select ll.id lead_id,ll.follow_up_date due,jsonb_build_object('lead_id',ll.id,'name',bb.name,'phone',case when private.playbook_blocked(org,ll.id) then null else bb.phone end,'follow_up_date',ll.follow_up_date,'checked',coalesce((nn.note->>'done')::boolean,false),'outcome',nn.note->>'outcome','call_script',dd.call_script) doc
  from public.leads ll join public.businesses bb on bb.organization_id=org and bb.id=ll.business_id join public.outreach_drafts dd on dd.organization_id=org and dd.lead_id=ll.id
  left join lateral (select private.playbook_note(n.body) note from public.lead_notes n where n.organization_id=org and n.lead_id=ll.id and private.playbook_note(n.body)->>'day'=day and private.playbook_note(n.body)->>'kind'='call' order by n.created_at desc,n.id desc limit 1) nn on true
  where ll.organization_id=org and ll.deleted_at is null and ((ll.follow_up_date<=day::date and ll.status not in ('Won','Lost','Suppressed') and not private.playbook_blocked(org,ll.id)) or nn.note is not null)
  order by ll.follow_up_date nulls last,ll.id limit 50 offset (page-1)*50
 )x),'[]'::jsonb));
end $$;
revoke all on function public.playbook_control(uuid,jsonb) from public,anon;
grant execute on function public.playbook_control(uuid,jsonb) to authenticated;
commit;
