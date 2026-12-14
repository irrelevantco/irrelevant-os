begin;
create table public.model_connections (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), user_id uuid not null references auth.users(id),
 provider_kind text not null check(provider_kind in ('ollama','local_openai','openai','anthropic','openrouter','custom','gemini')),
 base_url text not null, model_id text not null, encrypted_key text, usage_enabled boolean not null default false,
 verified_at timestamptz not null default now(), revision integer not null default 1, created_at timestamptz not null default now(), unique(organization_id,user_id,provider_kind)
);
create table public.model_assignments (
 organization_id uuid not null references public.organizations(id),user_id uuid not null references auth.users(id),
 batch_provider text not null default 'ollama', mobile_provider text not null default 'native', headless_8k boolean not null default false,
 muse_manual text not null default '' check(char_length(muse_manual)<=6000), source text not null default 'muse_manual' check(source='muse_manual'), primary key(organization_id,user_id)
);
create table public.paired_workers (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id),user_id uuid not null references auth.users(id),
 name text not null check(char_length(name) between 1 and 80), secret_hash text not null unique check(secret_hash~'^[a-f0-9]{64}$'),
 hardware text not null default 'RTX 3060 8GB',last_heartbeat timestamptz,revoked_at timestamptz,created_at timestamptz not null default now(), unique(organization_id,id)
);
create table public.agent_tasks (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id),user_id uuid not null references auth.users(id),
 version integer not null default 1 check(version=1),kind text not null default 'playbook_draft' check(kind='playbook_draft'),job_id uuid not null references public.agent_jobs(id),
 idempotency_key text not null,timeout_seconds integer not null default 180 check(timeout_seconds between 30 and 180),max_tokens integer not null default 512 check(max_tokens between 1 and 512),
 status text not null default 'queued' check(status in ('queued','running','succeeded','failed','unknown_outcome','cancelled')),unknown_outcome boolean not null default false,
 worker_id uuid,lease uuid,lease_until timestamptz,created_at timestamptz not null default now(),finished_at timestamptz,
 unique(organization_id,idempotency_key),unique(job_id),foreign key(organization_id,worker_id) references public.paired_workers(organization_id,id)
);
create index agent_tasks_pending on public.agent_tasks(organization_id,created_at) where status='queued';
create index paired_workers_recent on public.paired_workers(organization_id,last_heartbeat) where revoked_at is null;
alter table public.model_connections enable row level security;
alter table public.model_assignments enable row level security;
alter table public.paired_workers enable row level security;
alter table public.agent_tasks enable row level security;
revoke all on public.model_connections,public.model_assignments,public.paired_workers,public.agent_tasks from public,anon,authenticated;
-- Ciphertext and worker hashes are never projected by owner-facing state RPCs.
create policy operator_only on public.model_connections for select to authenticated using(user_id=(select auth.uid()) and (select private.is_owner(organization_id)));
create policy operator_only on public.model_assignments for select to authenticated using(user_id=(select auth.uid()) and (select private.is_owner(organization_id)));
create policy operator_only on public.paired_workers for select to authenticated using(user_id=(select auth.uid()) and (select private.is_owner(organization_id)));
create policy operator_only on public.agent_tasks for select to authenticated using(user_id=(select auth.uid()) and (select private.is_owner(organization_id)));
create function public.model_hub_control(org uuid,payload jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare op text:=payload->>'op'; item public.model_connections; settings public.model_assignments; row public.agent_jobs; day text:=(now() at time zone 'America/New_York')::date::text; amount integer:=0;
begin
 perform private.agent_authorize(org);
 perform pg_advisory_xact_lock(hashtextextended('agent:'||org::text,0));
 insert into public.model_assignments(organization_id,user_id) values(org,auth.uid()) on conflict do nothing;
 if op='save' then
  if char_length(payload->>'base_url') not between 8 and 500 or char_length(payload->>'model_id') not between 1 and 100 or char_length(coalesce(payload->>'encrypted_key',''))>12000 then raise exception 'Invalid connection';end if;
  if payload->>'provider_kind' not in ('ollama','local_openai') and coalesce(payload->>'encrypted_key','')='' then raise exception 'Encrypted key required';end if;
  insert into public.model_connections(organization_id,user_id,provider_kind,base_url,model_id,encrypted_key,usage_enabled)
   values(org,auth.uid(),payload->>'provider_kind',payload->>'base_url',payload->>'model_id',payload->>'encrypted_key',coalesce((payload->>'usage_enabled')::boolean,false))
   on conflict(organization_id,user_id,provider_kind) do update set base_url=excluded.base_url,model_id=excluded.model_id,encrypted_key=excluded.encrypted_key,usage_enabled=excluded.usage_enabled,verified_at=now(),revision=model_connections.revision+1;
 elsif op='remove' then
  delete from public.model_connections where organization_id=org and user_id=auth.uid() and provider_kind=payload->>'provider_kind';
  update public.model_assignments set batch_provider=case when batch_provider=payload->>'provider_kind' then 'ollama' else batch_provider end,mobile_provider=case when mobile_provider=payload->>'provider_kind' then 'native' else mobile_provider end where organization_id=org and user_id=auth.uid();
 elsif op='secret' then
  select * into item from public.model_connections where organization_id=org and user_id=auth.uid() and provider_kind=payload->>'provider_kind';return to_jsonb(item);
 elsif op='settings' then
  if payload->>'batch_provider' not in ('ollama','local_openai','openai','anthropic','openrouter','custom','gemini') or payload->>'mobile_provider' not in ('native','openai','anthropic','openrouter','custom','gemini') or char_length(coalesce(payload->>'muse_manual',''))>6000 then raise exception 'Invalid model assignment';end if;
  for item in select * from public.model_connections where organization_id=org and user_id=auth.uid() and provider_kind in (payload->>'batch_provider',payload->>'mobile_provider') loop
   if item.provider_kind not in ('ollama','local_openai') and not item.usage_enabled then raise exception 'Enable usage explicitly first';end if;
  end loop;
  if exists(select 1 from unnest(array[payload->>'batch_provider',payload->>'mobile_provider']) p where p not in ('native','ollama') and not exists(select 1 from public.model_connections where organization_id=org and user_id=auth.uid() and provider_kind=p)) then raise exception 'Verify the provider first';end if;
  update public.model_assignments set batch_provider=payload->>'batch_provider',mobile_provider=payload->>'mobile_provider',headless_8k=coalesce((payload->>'headless_8k')::boolean,false),muse_manual=coalesce(payload->>'muse_manual','') where organization_id=org and user_id=auth.uid();
 elsif op='revoke_worker' then
  update public.paired_workers set revoked_at=now() where organization_id=org and user_id=auth.uid() and id=(payload->>'id')::uuid;
  update public.agent_tasks set status='unknown_outcome',unknown_outcome=true,finished_at=now() where organization_id=org and worker_id=(payload->>'id')::uuid and status='running';
 elsif op='queue' then
  -- Native preparation creates bounded, deduplicated Playbook jobs; convert only
  -- jobs still queued before either local worker can claim them.
  perform public.directive_control(org,jsonb_build_object('op','prepare'));
  for row in select * from public.agent_jobs where organization_id=org and input->>'playbook_day'=day and input->>'ai_provider'='native' and status='queued' order by created_at limit 25 for update loop
   update public.agent_jobs set input=jsonb_set(input,'{ai_provider}','"paired"') where id=row.id;
   insert into public.agent_tasks(organization_id,user_id,job_id,idempotency_key) values(org,auth.uid(),row.id,'playbook:'||row.id) on conflict do nothing;
   if found then amount:=amount+1;end if;
  end loop;
  return jsonb_build_object('queued',amount);
 elsif op<>'state' then raise exception 'Unsupported model operation';end if;
 if op<>'state' then insert into public.audit_events(organization_id,actor_id,entity_type,entity_id,action,changed_fields) values(org,auth.uid(),'model_hub',org,op,array['connection_metadata']);end if;
 select * into settings from public.model_assignments where organization_id=org and user_id=auth.uid();
 return jsonb_build_object('settings',to_jsonb(settings),'connections',coalesce((select jsonb_agg(to_jsonb(c)-'encrypted_key'-'user_id'-'organization_id') from public.model_connections c where organization_id=org and user_id=auth.uid()),'[]'),
 'workers',coalesce((select jsonb_agg(to_jsonb(w)-'secret_hash'-'user_id'-'organization_id') from public.paired_workers w where organization_id=org and user_id=auth.uid()),'[]'),
 'queued',(select count(*) from public.agent_tasks where organization_id=org and user_id=auth.uid() and status='queued'));
end;$$;
revoke all on function public.model_hub_control(uuid,jsonb) from public,anon;
grant execute on function public.model_hub_control(uuid,jsonb) to authenticated;

create function public.worker_exchange(credential text,payload jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare w public.paired_workers;t public.agent_tasks;j public.agent_jobs;l public.leads;b public.businesses;r public.growth_reviews;d public.outreach_drafts;cfg public.model_assignments;op text:=payload->>'op';
begin
 select * into w from public.paired_workers where secret_hash=encode(sha256(convert_to(credential,'UTF8')),'hex') for update;
 if w.id is null or w.revoked_at is not null then raise exception 'worker_unauthorized' using errcode='28000';end if;
 if not exists(select 1 from public.organization_members where organization_id=w.organization_id and user_id=w.user_id and role='owner') then raise exception 'worker_unauthorized' using errcode='28000';end if;
 perform pg_advisory_xact_lock(hashtextextended('agent:'||w.organization_id::text,0));
 update public.paired_workers set last_heartbeat=now() where id=w.id;
 -- Expired leases are never retried automatically: a completed local model call
 -- may have occurred even if its result could not be acknowledged.
 update public.agent_jobs set status='failed',error='Paired worker result uncertain; review manually',lease_token=null,lease_until=null where id in(select job_id from public.agent_tasks where organization_id=w.organization_id and status='running' and lease_until<=now());
 update public.agent_tasks set status='unknown_outcome',unknown_outcome=true,finished_at=now() where organization_id=w.organization_id and status='running' and lease_until<=now();
 if op='heartbeat' then return jsonb_build_object('online',true);end if;
 if op='claim' then
  if coalesce((select paused from public.agent_settings where organization_id=w.organization_id),true) then return null;end if;
  if exists(select 1 from public.agent_tasks where organization_id=w.organization_id and status='running') then return null;end if;
  select * into t from public.agent_tasks where organization_id=w.organization_id and user_id=w.user_id and status='queued' order by created_at,id for update skip locked limit 1;
  if t.id is null then return null;end if;
  select * into j from public.agent_jobs where organization_id=w.organization_id and id=t.job_id for update;
  select * into l from public.leads where organization_id=w.organization_id and id=j.lead_id;
  if j.status<>'queued' or l.deleted_at is not null or l.status not in ('Discovered','Researching','Qualified','Ready for Outreach') or private.playbook_blocked(w.organization_id,l.id) or exists(select 1 from public.contact_events where organization_id=w.organization_id and lead_id=l.id) then
   update public.agent_tasks set status='cancelled',finished_at=now() where id=t.id;return null;end if;
  select * into b from public.businesses where organization_id=w.organization_id and id=l.business_id;
  select * into r from public.growth_reviews where organization_id=w.organization_id and lead_id=l.id;
  select * into d from public.outreach_drafts where organization_id=w.organization_id and lead_id=l.id;
  update public.agent_tasks set status='running',worker_id=w.id,lease=gen_random_uuid(),lease_until=now()+make_interval(secs=>timeout_seconds) where id=t.id returning * into t;
  update public.agent_jobs set status='running',started_at=now(),attempts=attempts+1,lease_token=t.lease,lease_until=t.lease_until,snapshot=jsonb_build_object('review_revision',r.revision,'draft_updated_at',d.updated_at,'business_updated_at',b.updated_at) where id=j.id;
  select * into cfg from public.model_assignments where organization_id=w.organization_id and user_id=w.user_id;
  return jsonb_build_object('id',t.id,'version',t.version,'lease',t.lease,'timeout_seconds',t.timeout_seconds,'max_tokens',t.max_tokens,'context',case when cfg.headless_8k then 8192 else 4096 end,'model','irrelevant-agent:8b','name',b.name,'website',b.website,'memory',(select asset from public.agent_memory where organization_id=w.organization_id));
 elsif op='finish' then
  select * into t from public.agent_tasks where organization_id=w.organization_id and id=(payload->>'id')::uuid for update;
  if t.status is distinct from 'running' or t.worker_id is distinct from w.id or t.lease is distinct from (payload->>'lease')::uuid or t.lease_until<=now() then raise exception 'Task lease expired or changed';end if;
  select * into j from public.agent_jobs where organization_id=w.organization_id and id=t.job_id for update;
  select * into l from public.leads where organization_id=w.organization_id and id=j.lead_id;
  select * into b from public.businesses where organization_id=w.organization_id and id=l.business_id;
  if private.playbook_blocked(w.organization_id,l.id) or l.deleted_at is not null or b.updated_at is distinct from (j.snapshot->>'business_updated_at')::timestamptz or exists(select 1 from public.contact_events where organization_id=w.organization_id and lead_id=l.id) or coalesce((select paused from public.agent_settings where organization_id=w.organization_id),true) then raise exception 'Task context changed';end if;
  if payload->>'error' is null and not coalesce(jsonb_array_length(payload->'result'->'points')=3 and char_length(payload->'result'->>'email_draft') between 1 and 12000 and char_length(payload->'result'->>'email_subject') between 1 and 160 and octet_length((payload->'result')::text)<=95000,false) then raise exception 'Invalid proposal';end if;
  update public.agent_tasks set status=case when payload->>'error' is null then 'succeeded' else 'unknown_outcome' end,unknown_outcome=payload->>'error' is not null,finished_at=now() where id=t.id;
  update public.agent_jobs set status=case when payload->>'error' is null then 'succeeded' else 'failed' end,result=payload->'result',error=left(payload->>'error',500),lease_token=null,lease_until=null,updated_at=now() where id=j.id;
  return jsonb_build_object('saved',true);
 end if;
 raise exception 'Unsupported worker operation';
end;$$;
revoke all on function public.worker_exchange(text,jsonb) from public;
grant execute on function public.worker_exchange(text,jsonb) to anon,authenticated;
commit;
