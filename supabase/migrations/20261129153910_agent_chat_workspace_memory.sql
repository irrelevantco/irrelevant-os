begin;
create table public.agent_chat_settings (
 organization_id uuid not null references public.organizations(id), user_id uuid not null references auth.users(id),
 provider text not null default 'workspace' check(provider in ('workspace','ollama','openai')),
 model text not null default '' check(length(model)<=100 and model ~ '^[a-zA-Z0-9_./:-]*$'),
 daily_paid_usd numeric(8,6) not null default 0 check(daily_paid_usd between 0 and 1),
 use_activity boolean not null default true, updated_at timestamptz not null default now(), primary key(organization_id,user_id)
);
create table public.agent_chat_threads (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), user_id uuid not null references auth.users(id),
 title text not null check(length(title) between 1 and 80), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(organization_id,user_id,id)
);
create table public.agent_chat_messages (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null, user_id uuid not null, thread_id uuid not null,
 role text not null check(role in ('user','assistant')), body text not null default '' check(length(body)<=12000),
 status text not null default 'complete' check(status in ('running','complete','stopped','error')), provider text not null default 'workspace',
 created_at timestamptz not null default clock_timestamp(), unique(organization_id,user_id,id),
 foreign key(organization_id,user_id,thread_id) references public.agent_chat_threads(organization_id,user_id,id) on delete cascade
);
create table public.agent_chat_requests (
 id uuid primary key, organization_id uuid not null references public.organizations(id), user_id uuid not null references auth.users(id),
 thread_id uuid references public.agent_chat_threads(id) on delete set null, assistant_id uuid references public.agent_chat_messages(id) on delete set null,
 fingerprint text not null, lease_token uuid not null default gen_random_uuid(), provider text not null check(provider in ('workspace','ollama','openai')),
 model text not null, reserved_usd numeric(10,8) not null check(reserved_usd between 0 and 1),
 estimated_usd numeric(10,8) check(estimated_usd>=0), input_tokens integer check(input_tokens>=0), output_tokens integer check(output_tokens>=0),
 status text not null default 'running' check(status in ('running','complete','stopped','error')), created_at timestamptz not null default now()
);
create table public.agent_chat_memories (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), user_id uuid not null references auth.users(id),
 body text not null check(length(btrim(body)) between 1 and 1000), updated_at timestamptz not null default now()
);
create table public.agent_chat_actions (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null, user_id uuid not null, message_id uuid not null,
 kind text not null check(kind in ('resume','pause','run','research_plan','research_audit','outreach_draft','discover','imports','email','audit','automation','meetings')),
 lead_id uuid, status text not null default 'proposed' check(status in ('proposed','running','done','error')),
 result text not null default '' check(length(result)<=1000), created_at timestamptz not null default now(),
 foreign key(organization_id,user_id,message_id) references public.agent_chat_messages(organization_id,user_id,id) on delete cascade,
 foreign key(organization_id,lead_id) references public.leads(organization_id,id)
);
create index chat_threads_owner on public.agent_chat_threads(organization_id,user_id,updated_at desc);
create index chat_messages_thread on public.agent_chat_messages(thread_id,created_at,id);
create index chat_request_allowance on public.agent_chat_requests(created_at,organization_id,user_id);
create index chat_memory_owner on public.agent_chat_memories(organization_id,user_id);
create index chat_action_message on public.agent_chat_actions(message_id,created_at);
-- Conversation data is private to its author AND requires current workspace ownership.
do $$declare t text;begin
 foreach t in array array['agent_chat_settings','agent_chat_threads','agent_chat_messages','agent_chat_requests','agent_chat_memories','agent_chat_actions'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 execute format('create policy author_owner_read on public.%I for select to authenticated using(user_id=(select auth.uid()) and private.is_owner(organization_id))',t);
 end loop;
end $$;
-- Guarded capability: serialized limits, idempotent turns, bounded proposals and an immutable usage reservation.
create function private.agent_chat_control(org uuid,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); op text:=payload->>'op'; tid uuid; mid uuid; rid uuid; item uuid; v text; cfg public.agent_chat_settings; req public.agent_chat_requests; a public.agent_chat_actions; reply jsonb; reserve numeric; fingerprints text;
begin
 if actor is null or not private.is_owner(org) then raise exception 'Workspace owner required';end if;
 if op='start' then perform pg_advisory_xact_lock(9194217406);end if;
 perform 1 from public.organizations where id=org for update;
 select * into cfg from public.agent_chat_settings where organization_id=org and user_id=actor;
 if cfg.organization_id is null then
 insert into public.agent_chat_settings(organization_id,user_id) values(org,actor) returning * into cfg;
 end if;
 if op='state' then
 tid:=nullif(payload->>'thread_id','')::uuid;
 if tid is null then select id into tid from public.agent_chat_threads where organization_id=org and user_id=actor order by updated_at desc,id limit 1;
 elsif not exists(select 1 from public.agent_chat_threads where id=tid and organization_id=org and user_id=actor) then raise exception 'Conversation unavailable';end if;
 return jsonb_build_object('settings',to_jsonb(cfg)-'user_id'-'organization_id','thread_id',tid,
 'threads',coalesce((select jsonb_agg(to_jsonb(t) order by t.updated_at desc) from(select id,title,updated_at from public.agent_chat_threads where organization_id=org and user_id=actor order by updated_at desc,id limit 20)t),'[]'),
 'messages',coalesce((select jsonb_agg(to_jsonb(m) order by m.created_at,m.id) from(select id,role,body,status,provider,created_at from public.agent_chat_messages where thread_id=tid and organization_id=org and user_id=actor order by created_at desc,id desc limit 80)m),'[]'),
 'actions',coalesce((select jsonb_agg((to_jsonb(x)-'organization_id'-'user_id')||jsonb_build_object('lead_name',b.name)) from public.agent_chat_actions x join public.agent_chat_messages m on m.id=x.message_id left join public.leads l on l.id=x.lead_id and l.organization_id=x.organization_id left join public.businesses b on b.id=l.business_id and b.organization_id=x.organization_id where m.thread_id=tid and x.organization_id=org and x.user_id=actor),'[]'),
 'memories',coalesce((select jsonb_agg(to_jsonb(m)-'user_id'-'organization_id' order by m.updated_at desc) from public.agent_chat_memories m where organization_id=org and user_id=actor),'[]'));
 elsif op='settings' then
 if payload->>'provider' not in ('workspace','ollama','openai') or length(coalesce(payload->>'model',''))>100 or coalesce(payload->>'model','') !~ '^[a-zA-Z0-9_./:-]*$' then raise exception 'Invalid chat provider';end if;
 if payload->>'provider'='openai' and (coalesce((payload->>'paid_approved')::boolean,false) is not true or coalesce((payload->>'daily_paid_usd')::numeric,0)<=0) then raise exception 'Explicit paid chat approval required';end if;
 update public.agent_chat_settings set provider=payload->>'provider',model=coalesce(payload->>'model',''),daily_paid_usd=coalesce((payload->>'daily_paid_usd')::numeric,0),use_activity=coalesce((payload->>'use_activity')::boolean,false),updated_at=now() where organization_id=org and user_id=actor;
 insert into public.audit_events(organization_id,entity_type,entity_id,action,changed_fields,actor_id) values(org,'agent_chat',org,'settings',array['provider','allowance','activity'],actor);
 return jsonb_build_object('message','Chat settings saved. No campaign or sending permission changed.');
 elsif op='memory_save' then
 v:=btrim(payload->>'body');item:=nullif(payload->>'id','')::uuid;
 if v is null or length(v) not between 1 and 1000 then raise exception 'Memory must contain 1 to 1000 characters';end if;
 if item is null then
 if (select count(*) from public.agent_chat_memories where organization_id=org and user_id=actor)>=20 then raise exception 'Remove an old memory before adding another';end if;
 insert into public.agent_chat_memories(organization_id,user_id,body) values(org,actor,v) returning id into item;
 else update public.agent_chat_memories set body=v,updated_at=now() where id=item and organization_id=org and user_id=actor;
 if not found then raise exception 'Memory unavailable';end if;end if;
 return jsonb_build_object('id',item,'message','Workspace memory saved. This is an owner note, not a verified business finding.');
 elsif op='memory_delete' then
 delete from public.agent_chat_memories where id=(payload->>'id')::uuid and organization_id=org and user_id=actor;
 return jsonb_build_object('message','Memory removed.');
 elsif op='forget' then
 tid:=nullif(payload->>'thread_id','')::uuid;
 delete from public.agent_chat_threads where organization_id=org and user_id=actor and (tid is null or id=tid);
 -- Usage reservations remain, without conversation text, so erasure cannot reset spending limits.
 return jsonb_build_object('message','Conversation removed. Usage reservations remain for allowance enforcement.');
 elsif op='start' then
 rid:=(payload->>'request_id')::uuid;tid:=nullif(payload->>'thread_id','')::uuid;v:=btrim(payload->>'text');
 if v is null or length(v) not between 1 and 4096 then raise exception 'Enter 1 to 4096 characters';end if;
 fingerprints:=encode(sha256(convert_to(coalesce(tid::text,'')||':'||v,'UTF8')),'hex');
 select * into req from public.agent_chat_requests where id=rid;
 if found then
 if req.organization_id<>org or req.user_id<>actor or req.fingerprint<>fingerprints then raise exception 'Request identity does not match';end if;
 return jsonb_build_object('replay',true,'request',to_jsonb(req)-'lease_token','message',(select to_jsonb(m) from public.agent_chat_messages m where id=req.assistant_id));end if;
 if exists(select 1 from public.agent_chat_requests where organization_id=org and user_id=actor and status='running' and created_at>now()-interval '90 seconds') then raise exception 'A response is already running';end if;
 if (select count(*) from public.agent_chat_requests where organization_id=org and user_id=actor and created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC')>=50 then raise exception 'Daily chat limit reached';end if;
 if payload->>'provider'<>cfg.provider then raise exception 'Chat settings changed; review and retry';end if;
 if cfg.provider<>'workspace' and (select count(*) from public.agent_chat_requests where provider<>'workspace' and status='running' and created_at>now()-interval '90 seconds')>=2 then raise exception 'Chat runtime is busy; wait for an active response';end if;
 reserve:=coalesce((payload->>'reserved_usd')::numeric,0);
 if reserve<0 or reserve>1 or (cfg.provider<>'openai' and reserve<>0) then raise exception 'Invalid cost reservation';end if;
 if cfg.provider='openai' then
 if exists(select 1 from public.agent_chat_requests where provider='openai' and status<>'running' and (estimated_usd is null or estimated_usd>reserved_usd) and created_at>=(date_trunc('day',now() at time zone 'UTC') at time zone 'UTC')) then raise exception 'Provider usage is uncertain; paid chat is paused for this UTC day';end if;
 if reserve<=0 or cfg.daily_paid_usd<=0 or reserve+coalesce((select sum(reserved_usd) from public.agent_chat_requests where organization_id=org and provider='openai' and created_at>=(date_trunc('day',now() at time zone 'UTC') at time zone 'UTC')),0)>least(cfg.daily_paid_usd,coalesce((payload->>'server_daily_cap')::numeric,0),1) then raise exception 'Daily paid chat allowance exhausted';end if;
 if reserve+coalesce((select sum(reserved_usd) from public.agent_chat_requests where provider='openai' and created_at>=(date_trunc('day',now() at time zone 'UTC') at time zone 'UTC')),0)>least(coalesce((payload->>'server_daily_cap')::numeric,0),1) then raise exception 'Server daily paid chat allowance exhausted';end if;end if;
 if tid is null then
 if (select count(*) from public.agent_chat_threads where organization_id=org and user_id=actor)>=20 then raise exception 'Remove an old conversation before creating another';end if;
 insert into public.agent_chat_threads(organization_id,user_id,title) values(org,actor,left(v,80)) returning id into tid;
 elsif not exists(select 1 from public.agent_chat_threads where id=tid and organization_id=org and user_id=actor) then raise exception 'Conversation unavailable';end if;
 if (select count(*) from public.agent_chat_messages where thread_id=tid)>=198 then raise exception 'Start a new conversation';end if;
 insert into public.agent_chat_messages(organization_id,user_id,thread_id,role,body) values(org,actor,tid,'user',v);
 insert into public.agent_chat_messages(organization_id,user_id,thread_id,role,status,provider) values(org,actor,tid,'assistant','running',cfg.provider) returning id into mid;
 insert into public.agent_chat_requests(id,organization_id,user_id,thread_id,assistant_id,fingerprint,provider,model,reserved_usd) values(rid,org,actor,tid,mid,fingerprints,cfg.provider,coalesce(payload->>'model',''),reserve) returning * into req;
 update public.agent_chat_threads set updated_at=now() where id=tid;
 return jsonb_build_object('replay',false,'request',to_jsonb(req));
 elsif op='finish' then
 select * into req from public.agent_chat_requests where id=(payload->>'request_id')::uuid and organization_id=org and user_id=actor for update;
 if not found or req.lease_token is distinct from nullif(payload->>'lease_token','')::uuid or req.status<>'running' then raise exception 'Response lease unavailable';end if;
 if payload->>'status' not in ('complete','stopped','error') then raise exception 'Invalid completion';end if;
 update public.agent_chat_requests set status=payload->>'status',estimated_usd=nullif(payload->>'estimated_usd','')::numeric,input_tokens=nullif(payload->>'input_tokens','')::integer,output_tokens=nullif(payload->>'output_tokens','')::integer where id=req.id;
 update public.agent_chat_messages set body=left(coalesce(payload->>'body',''),12000),status=payload->>'status' where id=req.assistant_id;
 if req.provider='openai' and (payload->>'estimated_usd' is null or (payload->>'estimated_usd')::numeric>req.reserved_usd) then update public.agent_chat_settings set provider='workspace',daily_paid_usd=0 where organization_id=org and user_id=actor;end if;
 return jsonb_build_object('message','Response recorded.');
 elsif op='propose' then
 select * into req from public.agent_chat_requests where id=(payload->>'request_id')::uuid and organization_id=org and user_id=actor and status='running';
 if not found or req.lease_token is distinct from nullif(payload->>'lease_token','')::uuid then raise exception 'Response lease unavailable';end if;
 if (select count(*) from public.agent_chat_actions where message_id=req.assistant_id)>=3 then raise exception 'Proposal limit reached';end if;
 item:=nullif(payload->>'lead_id','')::uuid;
 if item is not null and not exists(select 1 from public.leads where id=item and organization_id=org and deleted_at is null and status not in ('Won','Lost','Suppressed')) then raise exception 'Choose an active prospect';end if;
 if payload->>'kind' in ('research_plan','research_audit','outreach_draft','email','audit') and item is null then raise exception 'Choose a prospect';end if;
 insert into public.agent_chat_actions(organization_id,user_id,message_id,kind,lead_id) values(org,actor,req.assistant_id,payload->>'kind',item) returning * into a;
 return (to_jsonb(a)-'organization_id'-'user_id')||jsonb_build_object('lead_name',(select b.name from public.leads l join public.businesses b on b.id=l.business_id where l.id=a.lead_id and l.organization_id=org));
 elsif op='action_claim' then
 select * into a from public.agent_chat_actions where id=(payload->>'id')::uuid and organization_id=org and user_id=actor for update;
 if not found then raise exception 'Action unavailable';end if;
 if a.status<>'proposed' then return to_jsonb(a)-'organization_id'-'user_id';end if;
 update public.agent_chat_actions set status='running' where id=a.id;
 return (to_jsonb(a)-'organization_id'-'user_id')||jsonb_build_object('claimed',true,'status','running');
 elsif op='action_finish' then
 update public.agent_chat_actions set status=case when (payload->>'ok')::boolean then 'done' else 'error' end,result=left(coalesce(payload->>'result','Outcome unavailable; inspect the job queue before trying again.'),1000) where id=(payload->>'id')::uuid and organization_id=org and user_id=actor and status='running';
 return jsonb_build_object('message','Action outcome recorded.');
 end if;
 raise exception 'Unsupported chat operation';
end $$;
revoke all on function private.agent_chat_control(uuid,jsonb) from public,anon,authenticated;
create function public.agent_chat_control(org uuid,payload jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$select private.agent_chat_control(org,payload)$$;
revoke all on function public.agent_chat_control(uuid,jsonb) from public,anon;
grant execute on function public.agent_chat_control(uuid,jsonb) to authenticated;
-- The private schema is not exposed through PostgREST. Only its guarded entry point is reachable.
grant execute on function private.agent_chat_control(uuid,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
