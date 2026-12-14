begin;
alter table public.leads add column last_replied_at timestamptz, add column warm_status text check(warm_status in ('needs_reply','waiting_on_prospect','not_now','booked','closed'));
create index warm_action on public.leads(organization_id,warm_status,next_follow_up) where warm_status is not null;
create table public.lead_reply_threads(
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id),lead_id uuid,
 gmail_thread_id text, latest_gmail_message_id text, rfc_id text,
 channel text not null check(channel in ('email','phone')),sender_email text not null default '',subject text not null default '',snippet text not null default '',body_plain text not null default '' check(length(body_plain)<=50000),
 classification text not null check(classification in ('genuine','auto_reply','bounce','unmatched')),
 disposition text check(disposition in ('interested','not_now','no_thanks','wrong_contact')),
 received_at timestamptz not null, reviewed_at timestamptz, created_at timestamptz default now(),updated_at timestamptz default now(),
 unique(organization_id,gmail_thread_id),unique(organization_id,id),foreign key(organization_id,lead_id) references public.leads(organization_id,id));
create index thread_inbox on public.lead_reply_threads(organization_id,received_at desc);
create table public.lead_bookings(
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id),lead_id uuid not null,reply_thread_id uuid,source text not null check(source in ('email','phone','manual')),
 google_event_id text,event_summary text not null,location_text text not null,starts_at timestamptz not null,ends_at timestamptz not null,timezone text not null default 'America/New_York',
 status text not null check(status in ('confirmed','cancelled','unknown_outcome','pending')),created_by uuid not null default auth.uid() references auth.users(id),created_at timestamptz not null default now(),
 foreign key(organization_id,lead_id) references public.leads(organization_id,id),foreign key(organization_id,reply_thread_id) references public.lead_reply_threads(organization_id,id));
create unique index lead_bookings_active_slot_unique on public.lead_bookings(organization_id,lead_id,starts_at) where status<>'cancelled';
alter table public.lead_reply_threads enable row level security;
alter table public.lead_bookings enable row level security;
revoke all on public.lead_reply_threads,public.lead_bookings from public,anon,authenticated;
grant select on public.lead_reply_threads,public.lead_bookings to authenticated;
create policy owner_read on public.lead_reply_threads for select to authenticated using ((select private.is_owner(organization_id)));
create policy owner_read on public.lead_bookings for select to authenticated using ((select private.is_owner(organization_id)));

-- All mutations serialize with existing Playbook and send transactions.
create function public.reply_control(org uuid,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 op text:=p->>'op'; t public.lead_reply_threads; l public.leads; b public.lead_bookings; d public.email_deliveries;
 target uuid:=(p->>'lead')::uuid; addr text:=lower(trim(p->>'address')); kind text:=p->>'classification'; choice text:=p->>'choice';
 today date:=(now() at time zone 'America/New_York')::date; due date; stamp timestamptz; note text; h text;
begin
 perform private.agent_authorize(org);
 perform pg_advisory_xact_lock(hashtextextended('agent:'||org::text,0));
 if op='sync' then
  if coalesce(p->>'thread','') !~ '^[a-zA-Z0-9_-]{1,200}$' or coalesce(p->>'message','')='' or coalesce(addr,'')='' then raise exception 'Invalid mail identifiers';end if;
  stamp:=(p->>'received')::timestamptz;
  if kind not in ('bounce','auto_reply','genuine') or length(p->>'thread')>200 or length(p->>'message')>200 then raise exception 'Invalid message';end if;
  select * into t from public.lead_reply_threads where organization_id=org and gmail_thread_id=p->>'thread';
  if t.id is not null and (t.latest_gmail_message_id=p->>'message' or t.received_at>stamp) then return 'false';end if;
  target:=coalesce(t.lead_id,(select lead_id from public.outreach_logs where organization_id=org and status='sent' and thread_id=p->>'thread' order by created_at desc limit 1));
  if target is null then
   -- Ambiguous domains never pick an arbitrary customer.
   with matches as (select ll.id,lower(trim(bb.email))=addr exact from public.leads ll join public.businesses bb on bb.organization_id=org and bb.id=ll.business_id where ll.organization_id=org and ll.deleted_at is null and (lower(trim(bb.email))=addr or (kind='genuine' and private.website_domain(bb.website)=split_part(addr,'@',2))))
   select (array_agg(id))[1] into target from matches where exact or not exists(select 1 from matches where exact) having count(*)=1;
  end if;
  if kind='bounce' and not exists(select 1 from public.email_deliveries where organization_id=org and lead_id=target and recipient=addr and status='sent') then kind:='auto_reply';end if;
  if target is null and kind='genuine' then kind:='unmatched';end if;
  insert into public.lead_reply_threads(organization_id,lead_id,gmail_thread_id,latest_gmail_message_id,rfc_id,channel,sender_email,subject,snippet,body_plain,classification,received_at)
  values(org,target,p->>'thread',p->>'message',p->>'rfc','email',addr,left(p->>'subject',500),left(p->>'body',220),left(p->>'body',50000),kind,stamp)
  on conflict(organization_id,gmail_thread_id) do update set lead_id=excluded.lead_id,latest_gmail_message_id=excluded.latest_gmail_message_id,rfc_id=excluded.rfc_id,sender_email=excluded.sender_email,subject=excluded.subject,snippet=excluded.snippet,body_plain=excluded.body_plain,classification=excluded.classification,received_at=stamp,updated_at=now(),disposition=null,reviewed_at=null returning * into t;
  if target is null or kind='auto_reply' then return 'true';end if;
  if kind='bounce' then
   insert into public.suppressions(organization_id,to_email,reason) values(org,addr,'hard_bounce') on conflict do nothing;
   update public.leads set next_follow_up=null,warm_status='closed' where organization_id=org and id=target;
   return 'true';
  end if;
 elsif p->>'id' is not null then
  select * into t from public.lead_reply_threads where organization_id=org and id=(p->>'id')::uuid for update;
  if t.id is null or t.latest_gmail_message_id is distinct from p->>'message' then raise exception 'Reload this thread';end if;
  if op='attach' then
   if t.classification<>'unmatched' or target is null then raise exception 'Already attached';end if;
   update public.lead_reply_threads set lead_id=target,classification='genuine',updated_at=now() where id=t.id;
  else
   if t.classification<>'genuine' then raise exception 'No matched reply';end if;
   target:=t.lead_id;
  end if;
 end if;
 select * into l from public.leads where organization_id=org and id=target and deleted_at is null for update;
 if l.id is null then raise exception 'Missing lead';end if;
 if op in ('sync','attach','phone') then
  if op='phone' then
   insert into public.lead_reply_threads(organization_id,lead_id,channel,classification,received_at,reviewed_at) values(org,target,'phone','genuine',now(),now()) returning * into t;
   note:='Replied by phone';
  end if;
  if l.last_replied_at is null or l.last_replied_at<=t.received_at then
   update public.leads set last_replied_at=t.received_at,warm_status=case when warm_status in ('closed','booked') then warm_status else 'needs_reply' end,
   status=case when status in ('Discovered','Researching','Qualified','Contacted','Ready for Outreach','Outreach Sent') then 'Replied' else status end where id=target and organization_id=org;
  end if;
 elsif op='disposition' then
  if t.id is null or t.reviewed_at is not null or choice is null or l.warm_status='booked' and choice in ('interested','not_now') then raise exception 'Review current state';end if;
  due:=case choice when 'interested' then today when 'not_now' then (p->>'date')::date when 'wrong_contact' then today+1 end;
  if choice='not_now' and (due is null or due<=today or extract(dow from due)=0) then raise exception 'Choose a future date excluding Sunday';end if;
  if choice='wrong_contact' and extract(dow from due)=0 then due:=due+1;end if;
  if choice in ('no_thanks','wrong_contact') then
   insert into public.suppressions(organization_id,to_email,reason) values(org,t.sender_email,case choice when 'no_thanks' then 'opt_out' else choice end) on conflict do nothing;
  end if;
  update public.lead_reply_threads set disposition=choice,reviewed_at=now(),updated_at=now() where id=t.id;
  update public.leads set next_follow_up=due,warm_status=case choice when 'not_now' then choice when 'no_thanks' then 'closed' else 'needs_reply' end where id=target and organization_id=org;
  note:='Reply • '||choice||coalesce(' • '||due,'');
 elsif op='claim' then
  perform pg_advisory_xact_lock(hashtextextended('gmail:contact.irrelevantcollective@gmail.com',0));
  h:=p->>'hash';
  if exists(select 1 from public.suppression_entries se where se.organization_id=org and (se.email=addr or se.domain=split_part(addr,'@',2))) then raise exception 'Blocked recipient';end if;
  if t.id is null or t.channel<>'email' or t.rfc_id is null or t.sender_email<>addr or l.warm_status='closed' or private.playbook_blocked(org,target) or exists(select 1 from public.suppressions where organization_id=org and to_email=addr) then raise exception 'Blocked recipient';end if;
  if not exists(select 1 from private.google_connections g join public.agent_settings s using(organization_id) join public.acquisition_settings a using(organization_id) where g.organization_id=org and g.user_id=auth.uid() and g.key_id=p->>'key' and g.runtime=p->>'runtime' and g.sender_email=p->>'sender' and s.sender_email=g.sender_email and g.last_verified_at is not null and g.token_expires_at>now() and not s.paused and a.sending_enabled and 'https://www.googleapis.com/auth/gmail.send'=any(g.scopes)) then raise exception 'Sending disabled';end if;
  if (select count(*) from public.email_deliveries where organization_id=org and started_at at time zone 'America/New_York'>=today::timestamp)>=5 or (select count(*) from public.email_deliveries where started_at>now()-interval '24 hours')>=500 or exists(select 1 from public.email_deliveries where organization_id=org and recipient=addr and status in ('unknown','sending')) then raise exception 'Limit or unresolved send';end if;
  insert into public.email_deliveries(organization_id,lead_id,recipient,subject,body,draft_updated_at,review_revision,request_key,fingerprint,status,started_at,sender_email,approved_payload_hash,approved_by,approved_at,credential_key_id,runtime,provider_thread_id)
  values(org,target,addr,p->>'subject',p->>'body',now(),0,gen_random_uuid(),'reply:'||h,'sending',now(),p->>'sender',h,auth.uid(),now(),p->>'key',p->>'runtime',t.gmail_thread_id) returning * into d;
  insert into public.outreach_logs(organization_id,lead_id,attempt_id,phase,thread_id,approved_payload_hash,approved_by,status) values(org,target,d.id,'dispatch_started',t.gmail_thread_id,h,auth.uid(),'unknown_outcome');
  return to_jsonb(d.id);
 elsif op='finish' then
  update public.email_deliveries set status=case when p->>'result'='unknown_outcome' then 'unknown' else p->>'result' end,provider_message_id=p->>'provider',updated_at=now() where organization_id=org and id=(p->>'attempt')::uuid and lead_id=target and created_by=auth.uid() and status='sending' and fingerprint like 'reply:%' and p->>'result' in ('sent','failed','unknown_outcome') returning * into d;
  if d.id is null then raise exception 'Invalid attempt';end if;
  insert into public.outreach_logs(organization_id,lead_id,attempt_id,phase,provider_message_id,thread_id,approved_payload_hash,approved_by,status) values(org,target,d.id,'dispatch_finished',d.provider_message_id,d.provider_thread_id,d.approved_payload_hash,auth.uid(),p->>'result');
  if d.status='sent' then
   update public.lead_reply_threads set reviewed_at=now() where organization_id=org and gmail_thread_id=d.provider_thread_id and latest_gmail_message_id=p->>'latest';
   if found then update public.leads set warm_status='waiting_on_prospect',next_follow_up=private.next_outreach_business_day(now()) where organization_id=org and id=target and warm_status='needs_reply';end if;
  end if;
  note:='Threaded reply • '||(p->>'result');
 elsif op='reserve' then
  stamp:=(p->>'start')::timestamptz;
  if (p->>'source'='email') is distinct from (t.id is not null) or (t.id is not null and (t.channel<>'email' or t.lead_id is distinct from (p->>'lead')::uuid)) then raise exception 'Invalid source';end if;
  if stamp<=now() or extract(dow from stamp at time zone 'America/New_York')=0 or exists(select 1 from public.lead_bookings where organization_id=org and status<>'cancelled' and (lead_id=target or (starts_at<stamp+interval '75 minutes' and ends_at>stamp-interval '60 minutes'))) then raise exception 'Active visit or overlapping travel';end if;
  insert into public.lead_bookings(organization_id,lead_id,reply_thread_id,source,event_summary,location_text,starts_at,ends_at,status) values(org,target,t.id,p->>'source',p->>'summary',p->>'location',stamp,stamp+interval '15 minutes','pending') returning * into b;
  return to_jsonb(b);
 elsif op='cancelled' then
  update public.lead_bookings set status='cancelled' where organization_id=org and id=(p->>'booking')::uuid and created_by=auth.uid() and lead_id=target and status='confirmed' returning * into b;
  if b.id is null then raise exception 'Invalid booking';end if;
  update public.leads set warm_status='needs_reply',status='Replied',next_follow_up=today where organization_id=org and id=target and status='Meeting Scheduled' and warm_status='booked';
  note:='Spotlight cancellation verified';
 elsif op='book' then
  update public.lead_bookings set status=p->>'result',google_event_id=p->>'event' where organization_id=org and id=(p->>'booking')::uuid and created_by=auth.uid() and lead_id=target and status in ('pending','unknown_outcome') and p->>'result' in ('confirmed','cancelled','unknown_outcome') returning * into b;
  if b.id is null then raise exception 'Invalid reservation';end if;
  if b.status='confirmed' then
   update public.leads set status='Meeting Scheduled',warm_status='booked',next_follow_up=null where organization_id=org and id=target;
   update public.lead_reply_threads set reviewed_at=now() where organization_id=org and id=b.reply_thread_id;
   note:='Booked Spotlight • '||b.starts_at;
  end if;
 else raise exception 'Invalid operation';end if;
 if note is not null then insert into public.lead_notes(organization_id,lead_id,body) values(org,target,note);end if;
 return 'true';
end $$;
revoke all on function public.reply_control(uuid,jsonb) from public,anon;
grant execute on function public.reply_control(uuid,jsonb) to authenticated;
commit;
