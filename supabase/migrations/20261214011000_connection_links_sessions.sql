begin;
create table public.connection_links (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id),user_id uuid not null references auth.users(id),
 provider_kind text not null check(provider_kind in ('ollama','local_openai','openai','anthropic','openrouter','custom','gemini','google','chatgpt','paired_pc')),
 token_hash text not null unique check(token_hash~'^[a-f0-9]{64}$'),created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '10 minutes',
 used_at timestamptz,revoked_at timestamptz,expiry_logged boolean not null default false,
 desktop_poll_hash text unique,device_secret_hash text,device_name text,
 check(expires_at<=created_at+interval '10 minutes'),check((provider_kind='paired_pc')=(desktop_poll_hash is not null and device_secret_hash is not null))
);
create index connection_links_pending on public.connection_links(user_id,expires_at) where used_at is null and revoked_at is null;
create table private.connection_link_events (
 id bigint generated always as identity primary key,user_id uuid not null,organization_id uuid,link_id uuid,action text not null,created_at timestamptz not null default now()
);
create index connection_events_rate on private.connection_link_events(user_id,created_at);
alter table public.connection_links enable row level security;
alter table private.connection_link_events enable row level security;
revoke all on public.connection_links,private.connection_link_events from public,anon,authenticated;
create policy operator_read on public.connection_links for select to authenticated using(user_id=(select auth.uid()) and (select private.is_owner(organization_id)));
create function private.link_audit(org uuid,link uuid,event text) returns void language plpgsql security definer set search_path='' as $$begin
 insert into private.connection_link_events(user_id,organization_id,link_id,action) values(auth.uid(),org,link,event);
 if org is not null then insert into public.audit_events(organization_id,actor_id,entity_type,entity_id,action,changed_fields) values(org,auth.uid(),'connection_link',coalesce(link,org),event,array['connection_link']);end if;
end;$$;
revoke all on function private.link_audit(uuid,uuid,text) from public,anon,authenticated;
create function public.connection_link_control(org uuid,payload jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare op text:=payload->>'op';item public.connection_links;v public.connection_links;worker uuid;
begin
 perform private.agent_authorize(org);
 perform pg_advisory_xact_lock(hashtextextended('connection-links:'||auth.uid()::text,0));
 for v in update public.connection_links set expiry_logged=true where user_id=auth.uid() and expires_at<=now() and not expiry_logged and used_at is null and revoked_at is null returning * loop perform private.link_audit(v.organization_id,v.id,'expired');end loop;
 if op='create' then
  if (select count(*) from private.connection_link_events where user_id=auth.uid() and action='created' and created_at>now()-interval '10 minutes')>=10 then return jsonb_build_object('error','Too many links. Wait ten minutes.');end if;
  if payload->>'provider_kind'='paired_pc' and (coalesce(payload->>'desktop_poll_hash','')!~'^[a-f0-9]{64}$' or coalesce(payload->>'device_secret_hash','')!~'^[a-f0-9]{64}$' or char_length(coalesce(payload->>'device_name','')) not between 1 and 80) then raise exception 'Desktop pairing challenge required';end if;
  insert into public.connection_links(organization_id,user_id,provider_kind,token_hash,desktop_poll_hash,device_secret_hash,device_name)
  values(org,auth.uid(),payload->>'provider_kind',payload->>'token_hash',payload->>'desktop_poll_hash',payload->>'device_secret_hash',payload->>'device_name') returning * into item;
  perform private.link_audit(org,item.id,'created');return jsonb_build_object('id',item.id,'expires_at',item.expires_at);
 elsif op='list' then
  return coalesce((select jsonb_agg(jsonb_build_object('id',id,'provider_kind',provider_kind,'expires_at',expires_at)) from public.connection_links where organization_id=org and user_id=auth.uid() and used_at is null and revoked_at is null and expires_at>now()),'[]');
 elsif op='revoke' then
  update public.connection_links set revoked_at=now() where organization_id=org and user_id=auth.uid() and id=(payload->>'id')::uuid and revoked_at is null and used_at is null returning * into item;
  if item.id is not null then perform private.link_audit(org,item.id,'revoked');end if;return jsonb_build_object('revoked',true);
 elsif op in ('inspect','approve') then
  if (select count(*) from private.connection_link_events where user_id=auth.uid() and action='attempt' and created_at>now()-interval '10 minutes')>=30 then return jsonb_build_object('error','Too many attempts. Wait ten minutes.');end if;
  perform private.link_audit(null,null,'attempt');
  select * into item from public.connection_links where token_hash=payload->>'token_hash' for update;
  if item.id is null or item.user_id<>auth.uid() or item.organization_id<>org or item.used_at is not null or item.revoked_at is not null or item.expires_at<=now() then return jsonb_build_object('error','This link is expired, used, revoked or belongs to another workspace.');end if;
  if op='approve' then
   if item.provider_kind='paired_pc' and (select count(*) from public.paired_workers where organization_id=org and user_id=auth.uid() and revoked_at is null)>=10 then return jsonb_build_object('error','Revoke an unused PC before adding another.');end if;
   update public.connection_links set used_at=now() where id=item.id;
   if item.provider_kind='paired_pc' then
    insert into public.paired_workers(organization_id,user_id,name,secret_hash) values(org,auth.uid(),item.device_name,item.device_secret_hash) returning id into worker;
   end if;
   perform private.link_audit(org,item.id,'used');
  end if;
  return jsonb_build_object('id',item.id,'organization_id',org,'organization_name',(select name from public.organizations where id=org),'provider_kind',item.provider_kind,'expires_at',item.expires_at,'approved',op='approve');
 end if;raise exception 'Unsupported link operation';
end;$$;
revoke all on function public.connection_link_control(uuid,jsonb) from public,anon;
grant execute on function public.connection_link_control(uuid,jsonb) to authenticated;
-- A separate desktop-only challenge is required; the public link and phone
-- approval response never contain a device credential or polling secret.
create function public.desktop_pair_status(challenge text) returns jsonb language sql security definer set search_path='' as $$
 select coalesce((select jsonb_build_object('approved',l.used_at is not null and w.revoked_at is null,'worker_id',w.id) from public.connection_links l left join public.paired_workers w on w.organization_id=l.organization_id and w.secret_hash=l.device_secret_hash where l.desktop_poll_hash=encode(sha256(convert_to(challenge,'UTF8')),'hex') and l.provider_kind='paired_pc' and l.revoked_at is null and (l.expires_at>now() or (l.used_at>now()-interval '10 minutes'))),'{}'::jsonb);
$$;
revoke all on function public.desktop_pair_status(text) from public;
grant execute on function public.desktop_pair_status(text) to anon,authenticated;

create function public.operator_sessions(payload jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare session uuid:=nullif(auth.jwt()->>'session_id','')::uuid;
begin
 if auth.uid() is null then raise exception 'Sign in required';end if;
 if payload->>'op'='active' then return jsonb_build_object('active',exists(select 1 from auth.sessions where id=session and user_id=auth.uid() and (not_after is null or not_after>now())));end if;
 if not exists(select 1 from auth.sessions where id=session and user_id=auth.uid()) then raise exception 'Session revoked';end if;
 if payload->>'op'='revoke' then delete from auth.sessions where user_id=auth.uid() and id=(payload->>'id')::uuid;end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',id,'created_at',created_at,'last_seen',coalesce(refreshed_at,updated_at,created_at),'user_agent',left(user_agent,160),'current',id=session)) from (select * from auth.sessions where user_id=auth.uid() and (not_after is null or not_after>now()) order by created_at desc limit 50) s),'[]');
end;$$;
revoke all on function public.operator_sessions(jsonb) from public,anon;
grant execute on function public.operator_sessions(jsonb) to authenticated;
create function public.resolve_connection_link(link_hash text) returns jsonb language sql security definer set search_path='' as $$
 select jsonb_build_object('organization_id',l.organization_id) from public.connection_links l where l.token_hash=link_hash and l.user_id=auth.uid() and private.is_owner(l.organization_id) and l.used_at is null and l.revoked_at is null and l.expires_at>now();
$$;
revoke all on function public.resolve_connection_link(text) from public,anon;
grant execute on function public.resolve_connection_link(text) to authenticated;
commit;
