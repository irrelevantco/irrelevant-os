begin;
-- Preserve per-owner, per-encryption-key installations and all CRM/lead schemas.
-- Legacy records are deliberately unverified until an explicit provider check.
alter table private.google_connections
  add column sender_email text check(sender_email is null or sender_email=email),
  add column token_expires_at timestamptz,
  add column last_verified_at timestamptz,
  add column runtime text check(runtime in ('web','desktop'));

create policy owning_operator on private.google_connections for all to authenticated
  using (user_id=(select auth.uid()) and (select private.is_owner(organization_id)))
  with check (user_id=(select auth.uid()) and (select private.is_owner(organization_id)));
-- No direct client grants. RPC still authorizes both owner and auth.uid().
revoke all on private.google_connections from public,anon,authenticated;

create or replace function public.google_connection(org uuid,payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 c private.google_connections;
 kid text:=coalesce(payload->>'key_id','primary');
 op text:=coalesce(payload->>'op','get');
begin
 perform private.agent_authorize(org);
 perform pg_advisory_xact_lock(hashtextextended('google:'||org::text||':'||auth.uid()::text||':'||kid,0));
 select * into c from private.google_connections where organization_id=org and user_id=auth.uid() and key_id=kid;
 if payload ? 'expected_ciphertext' and (c.user_id is null or c.ciphertext is distinct from payload->>'expected_ciphertext') then
   raise exception 'Google connection changed; reload before retrying';
 end if;
 if op='save' then
  if c.runtime is not null and c.runtime is distinct from payload->>'runtime' then
    raise exception 'Use a separate OAuth encryption key for each runtime';
  end if;
  if payload->>'email' is distinct from 'contact.irrelevantcollective@gmail.com' then raise exception 'Connect the configured company Gmail account';end if;
  insert into private.google_connections(organization_id,user_id,key_id,email,ciphertext,scopes,sender_email,token_expires_at,last_verified_at,runtime)
  values(org,auth.uid(),kid,payload->>'email',payload->>'ciphertext',array(select jsonb_array_elements_text(payload->'scopes')),
    payload->>'sender_email',(payload->>'token_expires_at')::timestamptz,(payload->>'last_verified_at')::timestamptz,payload->>'runtime')
  on conflict(organization_id,user_id,key_id) do update set
    ciphertext=excluded.ciphertext,scopes=excluded.scopes,sender_email=excluded.sender_email,
    token_expires_at=excluded.token_expires_at,last_verified_at=excluded.last_verified_at,runtime=excluded.runtime,updated_at=now();
 elsif op='delete' then
  delete from private.google_connections where organization_id=org and user_id=auth.uid() and key_id=kid;
  update public.acquisition_settings set sending_enabled=false,updated_at=now() where organization_id=org and not exists(select 1 from private.google_connections where organization_id=org and user_id=auth.uid());
 elsif op='invalidate' then
  if not (payload ? 'expected_ciphertext') then raise exception 'Credential revision required';end if;
  update private.google_connections set token_expires_at='epoch',updated_at=now()
    where organization_id=org and user_id=auth.uid() and key_id=kid;
 elsif op not in ('get','status') then raise exception 'Invalid credential operation';end if;
 if op in ('save','delete','invalidate') then
  insert into public.audit_events(organization_id,actor_id,entity_type,entity_id,action,changed_fields)
    values(org,auth.uid(),'google_connection',org,case when op='delete' then 'delete' else 'update' end,array['connection']);
 end if;
 select * into c from private.google_connections where organization_id=org and user_id=auth.uid() and key_id=kid;
 if c.user_id is null then return null;end if;
 if op='status' then
  return jsonb_build_object('sender_email',c.sender_email,'scopes',c.scopes,
    'token_expires_at',c.token_expires_at,'last_verified_at',c.last_verified_at,'runtime',c.runtime);
 end if;
 return to_jsonb(c);
end $$;
revoke all on function public.google_connection(uuid,jsonb) from public,anon;
grant execute on function public.google_connection(uuid,jsonb) to authenticated;
commit;
