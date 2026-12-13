begin;
create table public.suppressions (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 to_email text not null check(to_email=lower(trim(to_email)) and to_email ~ '^[^[:space:]@]+@[^[:space:]@]+$'),
 reason text not null default 'Operator suppression' check(char_length(reason) between 1 and 2000),
 created_by uuid not null default auth.uid() references auth.users(id), created_at timestamptz not null default now(),
 unique(organization_id,to_email)
);
alter table public.suppressions enable row level security;
revoke all on public.suppressions from public,anon,authenticated;
grant select,insert on public.suppressions to authenticated;
create policy owner_read on public.suppressions for select to authenticated using ((select private.is_owner(organization_id)));
create policy owner_insert on public.suppressions for insert to authenticated with check (created_by=(select auth.uid()) and (select private.is_owner(organization_id)));

alter table public.email_deliveries
 add column sender_email text,
 add column approved_payload_hash text check(approved_payload_hash ~ '^[0-9a-f]{64}$'),
 add column approved_by uuid references auth.users(id),
 add column approved_at timestamptz,
 add column credential_key_id text,
 add column runtime text check(runtime in ('web','desktop'));
-- One schedule, with the requested public name as a read-only compatibility alias.
alter table public.leads add column follow_up_date date generated always as (next_follow_up) stored;

create table public.outreach_logs (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 lead_id uuid not null, attempt_id uuid not null,
 phase text not null check(phase in ('dispatch_started','dispatch_finished')),
 provider_message_id text, thread_id text,
 approved_payload_hash text not null check(approved_payload_hash ~ '^[0-9a-f]{64}$'),
 approved_by uuid not null references auth.users(id),
 status text not null check(status in ('sent','failed','unknown_outcome')),
 created_at timestamptz not null default now(),
 foreign key(organization_id,lead_id) references public.leads(organization_id,id),
 foreign key(organization_id,attempt_id) references public.email_deliveries(organization_id,id),
 unique(organization_id,attempt_id,phase),
 check(status<>'sent' or provider_message_id is not null)
);
alter table public.outreach_logs enable row level security;
revoke all on public.outreach_logs from public,anon,authenticated;
grant select on public.outreach_logs to authenticated;
create policy owner_read on public.outreach_logs for select to authenticated using ((select private.is_owner(organization_id)));
create function private.outreach_log_immutable() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'Outreach logs are append-only';end $$;
revoke all on function private.outreach_log_immutable() from public,anon,authenticated;
create trigger outreach_log_immutable before update or delete on public.outreach_logs for each row execute function private.outreach_log_immutable();

create function private.outreach_hash(org uuid,lead uuid,sender text,recipient text,subject text,body text)
returns text language sql immutable set search_path='' as $$
 select encode(extensions.digest(convert_to(
 '{"organization_id":'||to_json(org::text)::text||',"lead_id":'||to_json(lead::text)::text||
 ',"sender_email":'||to_json(lower(trim(sender)))::text||',"to_email":'||to_json(lower(trim(recipient)))::text||
 ',"subject":'||to_json(trim(subject))::text||',"body":'||to_json(body)::text||'}','UTF8'),'sha256'),'hex');
$$;
create function private.next_outreach_business_day(instant timestamptz) returns date language plpgsql immutable set search_path='' as $$
declare d date:=(instant at time zone 'America/New_York')::date+1;
begin while extract(isodow from d)>5 loop d:=d+1;end loop;return d;end $$;
revoke all on function private.outreach_hash(uuid,uuid,text,text,text,text),private.next_outreach_business_day(timestamptz) from public,anon,authenticated;

-- The owner-facing suppression registry and legacy opt-out routes agree.
insert into public.suppressions(organization_id,to_email,reason,created_by)
 select s.organization_id,lower(trim(s.email)),left(coalesce(nullif(trim(s.reason),''),'Legacy opt-out'),2000),s.created_by
 from public.suppression_entries s where lower(trim(s.email)) ~ '^[^[:space:]@]+@[^[:space:]@]+$'
 on conflict(organization_id,to_email) do nothing;
create function private.sync_outreach_suppression() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if lower(trim(new.email)) ~ '^[^[:space:]@]+@[^[:space:]@]+$' then
  insert into public.suppressions(organization_id,to_email,reason,created_by)
  values(new.organization_id,lower(trim(new.email)),coalesce(nullif(trim(new.reason),''),'Legacy opt-out'),new.created_by) on conflict do nothing;
 end if;return new;
end $$;
revoke all on function private.sync_outreach_suppression() from public,anon,authenticated;
create trigger sync_outreach_suppression after insert or update on public.suppression_entries for each row execute function private.sync_outreach_suppression();

-- Hard stop in the database as well as source; environment flags cannot opt in.
create or replace function private.engine_campaign(org uuid,key_id text) returns boolean language sql stable security definer set search_path='' as $$select false;$$;
create or replace function private.engine_approve_campaign(org uuid,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
begin perform private.agent_authorize(org);raise exception 'Legacy campaigns are disabled. Approve each exact message.';end $$;
update public.engine_settings set campaign_until=null;
update public.email_deliveries d set status='cancelled',updated_at=now()
 where d.status='queued' and exists(select 1 from public.engine_outbox o where o.organization_id=d.organization_id and o.delivery_id=d.id);
-- Pre-hash queued approvals need a fresh, explicit review. Preserve the old row
-- but release its fingerprint for that new approval; sent/unknown rows stay locked.
update public.email_deliveries set status='cancelled',fingerprint='pre-exact-approval:'||id::text,updated_at=now()
 where status='queued' and approved_payload_hash is null;

alter function public.approve_email_delivery(uuid,jsonb) set schema private;
alter function private.approve_email_delivery(uuid,jsonb) rename to approve_email_delivery_v1;
revoke all on function private.approve_email_delivery_v1(uuid,jsonb) from public,anon,authenticated;
create function public.approve_email_delivery(org uuid,payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare answer jsonb;d public.email_deliveries;g private.google_connections;h text;
begin
 perform private.agent_authorize(org);perform pg_advisory_xact_lock(hashtextextended('agent:'||org::text,0));
 select * into g from private.google_connections where organization_id=org and user_id=auth.uid() and key_id=payload->>'key_id';
 if g.sender_email is null or g.sender_email is distinct from payload->>'sender_email' or g.runtime is distinct from payload->>'runtime' or g.last_verified_at is null or g.token_expires_at<=now() or g.token_expires_at is null
    or not ('https://www.googleapis.com/auth/gmail.send'=any(g.scopes)) then raise exception 'Verified sender mailbox is missing or disconnected';end if;
 if exists(select 1 from public.suppressions where organization_id=org and to_email=lower(trim(payload->>'recipient'))) then raise exception 'Recipient is suppressed';end if;
 if exists(select 1 from public.email_deliveries where organization_id=org and recipient=lower(trim(payload->>'recipient')) and status in ('unknown','sending')) then raise exception 'Previous dispatch is unresolved; check Gmail before another approval';end if;
 answer:=private.approve_email_delivery_v1(org,payload);
 select * into d from public.email_deliveries where organization_id=org and id=(answer->>'id')::uuid and created_by=auth.uid() for update;
 h:=private.outreach_hash(org,d.lead_id,g.sender_email,d.recipient,d.subject,d.body);
 if d.lead_id is distinct from (payload->>'lead_id')::uuid or h is distinct from payload->>'approved_payload_hash' then raise exception 'Approval payload changed; review the saved draft again';end if;
 if d.approved_payload_hash is not null and d.approved_payload_hash is distinct from h then raise exception 'Approval changed; use a new request';end if;
 update public.email_deliveries set sender_email=g.sender_email,approved_payload_hash=h,approved_by=auth.uid(),approved_at=coalesce(approved_at,now()),credential_key_id=g.key_id,runtime=g.runtime where id=d.id;
 return jsonb_build_object('id',d.id,'approved_payload_hash',h);
end $$;
revoke all on function public.approve_email_delivery(uuid,jsonb) from public,anon;
grant execute on function public.approve_email_delivery(uuid,jsonb) to authenticated;

create or replace function private.engine_claim_manual(org uuid,payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.email_deliveries;g private.google_connections;b public.businesses;s public.agent_settings;draft public.outreach_drafts;body text;claimed jsonb;
begin
 perform private.agent_authorize(org);perform pg_advisory_xact_lock(hashtextextended('agent:'||org::text,0));
 perform pg_advisory_xact_lock(hashtextextended('gmail:contact.irrelevantcollective@gmail.com',0));
 select * into d from public.email_deliveries where organization_id=org and id=(payload->>'id')::uuid and created_by=auth.uid() for update;
 if d.id is null or d.status<>'queued' then return null;end if;
 if d.approved_by is distinct from auth.uid() or d.approved_payload_hash is null or d.approved_payload_hash is distinct from payload->>'approved_payload_hash' then raise exception 'Exact payload approval is missing or changed';end if;
 select * into g from private.google_connections where organization_id=org and user_id=auth.uid() and key_id=d.credential_key_id;
 if g.sender_email is distinct from d.sender_email or g.sender_email is null or g.runtime is distinct from d.runtime or g.runtime is distinct from payload->>'runtime'
    or g.key_id is distinct from payload->>'key_id' or g.last_verified_at is null or g.token_expires_at is null or g.token_expires_at<=now()
    or not ('https://www.googleapis.com/auth/gmail.send'=any(g.scopes)) then raise exception 'Verified sender mailbox is missing or disconnected';end if;
 select b1.* into b from public.businesses b1 join public.leads l on l.business_id=b1.id and l.organization_id=b1.organization_id where l.id=d.lead_id and l.organization_id=org;
 select * into s from public.agent_settings where organization_id=org;
 select * into draft from public.outreach_drafts where organization_id=org and lead_id=d.lead_id;
 body:=draft.email_draft||E'\n\n'||s.sender_name||E'\niRRELEVANT CO\ncontact.irrelevantcollective@gmail.com\n'||s.postal_address||E'\n\nTo opt out of further contact, reply and let us know.';
 if private.outreach_hash(org,d.lead_id,s.sender_email,b.email,d.subject,body) is distinct from d.approved_payload_hash or draft.updated_at is distinct from d.draft_updated_at then raise exception 'Draft, sender, recipient or approval changed';end if;
 if exists(select 1 from public.suppressions where organization_id=org and to_email=lower(trim(d.recipient))) then raise exception 'Recipient is suppressed';end if;
 if exists(select 1 from public.email_deliveries where organization_id=org and recipient=d.recipient and id<>d.id and status in ('unknown','sending')) then raise exception 'Previous dispatch is unresolved; no resend is permitted';end if;
 if (select count(*) from public.email_deliveries where started_at>now()-interval '24 hours')>=500 then raise exception 'Shared Gmail safety allowance reached';end if;
 claimed:=private.claim_email_delivery_legacy(org,payload);
 if claimed is null then return null;end if;
 -- Conservative durable start event exists before HTTP. A crash cannot look unsent.
 insert into public.outreach_logs(organization_id,lead_id,attempt_id,phase,approved_payload_hash,approved_by,status)
 values(org,d.lead_id,d.id,'dispatch_started',d.approved_payload_hash,d.approved_by,'unknown_outcome');
 return claimed;
end $$;

alter function public.finish_email_delivery(uuid,jsonb) set schema private;
alter function private.finish_email_delivery(uuid,jsonb) rename to finish_email_delivery_v1;
revoke all on function private.finish_email_delivery_v1(uuid,jsonb) from public,anon,authenticated;
create function public.finish_email_delivery(org uuid,payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.email_deliveries;outcome text:=coalesce(payload->>'status',case when payload->>'message_id' is null then 'unknown_outcome' else 'sent' end);
begin
 perform private.agent_authorize(org);perform pg_advisory_xact_lock(hashtextextended('agent:'||org::text,0));
 select * into d from public.email_deliveries where organization_id=org and id=(payload->>'id')::uuid and created_by=auth.uid() for update;
 if d.id is null or d.approved_payload_hash is distinct from payload->>'approved_payload_hash' then raise exception 'Approved dispatch unavailable';end if;
 if d.status in ('sent','failed','unknown') then return jsonb_build_object('saved',true,'status',d.status);end if;
 if d.status<>'sending' or outcome not in ('sent','failed','unknown_outcome') then raise exception 'No active approved dispatch';end if;
 if outcome='sent' then
  if payload->>'message_id' is null then raise exception 'Gmail message ID required';end if;
  perform private.finish_email_delivery_v1(org,payload);
  update public.leads set status='Outreach Sent',next_follow_up=private.next_outreach_business_day(now())
    where organization_id=org and id=d.lead_id and status in ('Qualified','Ready for Outreach','Contacted','Outreach Sent')
      and not private.agent_blocked(org,d.lead_id);
 else
  update public.email_deliveries set status=case when outcome='failed' then 'failed' else 'unknown' end,error=case when outcome='failed' then 'Gmail rejected this dispatch; a new reviewed approval is required.' else 'Delivery is uncertain. Check Gmail; never automatically resend.' end,updated_at=now() where id=d.id;
 end if;
 insert into public.outreach_logs(organization_id,lead_id,attempt_id,phase,provider_message_id,thread_id,approved_payload_hash,approved_by,status)
 values(org,d.lead_id,d.id,'dispatch_finished',payload->>'message_id',payload->>'thread_id',d.approved_payload_hash,d.approved_by,outcome);
 return jsonb_build_object('saved',true,'status',outcome);
end $$;
revoke all on function public.finish_email_delivery(uuid,jsonb) from public,anon;
grant execute on function public.finish_email_delivery(uuid,jsonb) to authenticated;

-- Include the new additive stage without changing existing tenant/RLS predicates.
do $$ declare definition text;begin
 definition:=pg_get_functiondef('public.pipeline_page(uuid,jsonb)'::regprocedure);
 definition:=replace(definition,'''Contacted'',''Replied''','''Contacted'',''Outreach Sent'',''Replied''');
 execute definition;
 definition:=pg_get_functiondef('public.crm_summary(uuid)'::regprocedure);
 definition:=replace(definition,'''Contacted'',','''Contacted'',''Outreach Sent'',');
 execute definition;
end $$;
commit;
