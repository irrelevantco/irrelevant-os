begin;
create function public.model_task_control(org uuid,payload jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare cfg public.model_assignments;t public.agent_tasks;j public.agent_jobs;b public.businesses;r public.growth_reviews;d public.outreach_drafts;op text:=payload->>'op';
begin
 perform private.agent_authorize(org);perform pg_advisory_xact_lock(hashtextextended('agent:'||org::text,0));
 select * into cfg from public.model_assignments where organization_id=org and user_id=auth.uid();
 if cfg.batch_provider is null or cfg.batch_provider='ollama' then raise exception 'Use the paired PC for local Ollama batches';end if;
 if not exists(select 1 from public.model_connections where organization_id=org and user_id=auth.uid() and provider_kind=cfg.batch_provider and (provider_kind='local_openai' or usage_enabled)) then raise exception 'Verify and enable the selected provider first';end if;
 if coalesce((select paused from public.agent_settings where organization_id=org),true) then raise exception 'Preparation paused';end if;
 if op='claim' then
  update public.agent_jobs set status='failed',lease_token=null,lease_until=null,error='Provider task timed out; no automatic retry' where id in(select job_id from public.agent_tasks where organization_id=org and worker_id is null and status='running' and lease_until<=now());
  update public.agent_tasks set status='unknown_outcome',unknown_outcome=true,finished_at=now() where organization_id=org and worker_id is null and status='running' and lease_until<=now();
  if exists(select 1 from public.agent_tasks where organization_id=org and status='running') then return null;end if;
  select * into t from public.agent_tasks where organization_id=org and user_id=auth.uid() and status='queued' order by created_at for update skip locked limit 1;
  if t.id is null then return null;end if;
  select * into j from public.agent_jobs where organization_id=org and id=t.job_id for update;
  select bb.* into b from public.businesses bb join public.leads ll on ll.organization_id=org and ll.business_id=bb.id where bb.organization_id=org and ll.id=j.lead_id and ll.deleted_at is null and ll.status in ('Discovered','Researching','Qualified','Ready for Outreach') and not private.playbook_blocked(org,ll.id) and not exists(select 1 from public.contact_events where organization_id=org and lead_id=ll.id);
  if b.id is null or j.status<>'queued' then update public.agent_tasks set status='cancelled',finished_at=now() where id=t.id;return null;end if;
  select * into r from public.growth_reviews where organization_id=org and lead_id=j.lead_id;
  select * into d from public.outreach_drafts where organization_id=org and lead_id=j.lead_id;
  update public.agent_tasks set status='running',lease=gen_random_uuid(),lease_until=now()+interval '3 minutes' where id=t.id returning * into t;
  update public.agent_jobs set status='running',started_at=now(),attempts=attempts+1,lease_token=t.lease,lease_until=t.lease_until,snapshot=jsonb_build_object('review_revision',r.revision,'draft_updated_at',d.updated_at,'business_updated_at',b.updated_at),input=jsonb_set(input,'{execution_provider}',to_jsonb(cfg.batch_provider)) where id=j.id;
  return jsonb_build_object('id',t.id,'lease',t.lease,'provider_kind',cfg.batch_provider,'name',b.name,'website',b.website,'memory',(select asset from public.agent_memory where organization_id=org));
 elsif op='finish' then
  select * into t from public.agent_tasks where organization_id=org and user_id=auth.uid() and id=(payload->>'id')::uuid for update;
  if t.status is distinct from 'running' or t.worker_id is not null or t.lease is distinct from (payload->>'lease')::uuid or t.lease_until<=now() then raise exception 'Task changed';end if;
  select * into j from public.agent_jobs where organization_id=org and id=t.job_id for update;
  if j.input->>'execution_provider' is distinct from cfg.batch_provider or private.playbook_blocked(org,j.lead_id) or not exists(select 1 from public.leads ll join public.businesses bb on bb.organization_id=org and bb.id=ll.business_id where ll.organization_id=org and ll.id=j.lead_id and ll.deleted_at is null and ll.status in ('Discovered','Researching','Qualified','Ready for Outreach') and bb.updated_at=(j.snapshot->>'business_updated_at')::timestamptz and not exists(select 1 from public.contact_events where organization_id=org and lead_id=ll.id)) then raise exception 'Task provider or context changed';end if;
  if payload->>'error' is null and not coalesce(jsonb_array_length(payload->'result'->'points')=3 and char_length(payload->'result'->>'email_draft') between 1 and 12000 and char_length(payload->'result'->>'email_subject') between 1 and 160 and octet_length((payload->'result')::text)<=95000,false) then raise exception 'Invalid proposal';end if;
  update public.agent_tasks set status=case when payload->>'error' is null then 'succeeded' else 'unknown_outcome' end,unknown_outcome=payload->>'error' is not null,finished_at=now() where id=t.id;
  update public.agent_jobs set status=case when payload->>'error' is null then 'succeeded' else 'failed' end,result=payload->'result',error=left(payload->>'error',500),lease_token=null,lease_until=null,updated_at=now() where id=j.id;
  return jsonb_build_object('saved',true);
 end if;raise exception 'Unsupported task operation';
end;$$;
revoke all on function public.model_task_control(uuid,jsonb) from public,anon;
grant execute on function public.model_task_control(uuid,jsonb) to authenticated;
-- Outbound PC claim remains Ollama-only even after a cloud role is selected.
-- Keep the reviewed worker function and add the role guard without duplicating it.
do $$declare body text;begin
 select pg_get_functiondef('public.worker_exchange(text,jsonb)'::regprocedure) into body;
 body:=replace(body,'if op=''claim'' then','if op=''claim'' then
  if coalesce((select batch_provider from public.model_assignments where organization_id=w.organization_id and user_id=w.user_id),''ollama'')<>''ollama'' then return null;end if;');
 execute body;
end;$$;
do $$declare body text;begin
 select pg_get_functiondef('public.model_hub_control(uuid,jsonb)'::regprocedure) into body;
 body:=replace(body,'if op=''save'' then','if op=''save'' then
  if (select revision from public.model_connections where organization_id=org and user_id=auth.uid() and provider_kind=payload->>''provider_kind'') is distinct from (payload->>''expected_revision'')::integer then raise exception ''Connection changed. Reload before verifying again.'';end if;');
 body:=replace(body,'elsif op=''revoke_worker'' then','elsif op=''revoke_worker'' then
  update public.agent_jobs set status=''failed'',error=''PC access revoked; result uncertain'',lease_token=null,lease_until=null where id in(select job_id from public.agent_tasks where organization_id=org and worker_id=(payload->>''id'')::uuid and status=''running'');');
 execute body;
end;$$;

do $$declare body text;name text;begin
 foreach name in array array['public.worker_exchange(text,jsonb)','public.model_task_control(uuid,jsonb)'] loop
  select pg_get_functiondef(name::regprocedure) into body;
  body:=replace(body,'''website'',b.website,''memory''','''website'',b.website,''brand_brief'',coalesce(cfg.muse_manual,''''),''memory''');
  execute body;
 end loop;
end;$$;

do $$declare body text;begin
 select pg_get_functiondef('public.playbook_control(uuid,jsonb)'::regprocedure) into body;
 body:=replace(body,'coalesce(input->>''ai_provider'','''')<>''native''','input->>''ai_provider''=''ollama''');
 execute body;
end;$$;
commit;
