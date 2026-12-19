begin;
create table private.website_requests(
 id uuid primary key default gen_random_uuid(), request_id uuid unique not null,
 source_hash text not null, submission jsonb not null check(jsonb_typeof(submission)='object' and octet_length(submission::text)<=16384),
 created_at timestamptz not null default now(), notified_at timestamptz
);
create index website_recent on private.website_requests(created_at);
create table private.website_paypal_events(event_id text primary key, event_kind text not null, received_at timestamptz not null default now());
revoke all on private.website_requests,private.website_paypal_events from public,anon,authenticated;
create function public.website_capture(request_id uuid,source_hash text,submission jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare saved private.website_requests;
begin
 perform pg_advisory_xact_lock(19510119);
 select * into saved from private.website_requests w where w.request_id=$1;
 if found then
   if saved.submission<>$3 then return '{"conflict":true}'; end if;
 else
   if (select count(*) from private.website_requests w where w.created_at>now()-interval '10 minutes' and w.source_hash=$2)>=5
      or (select count(*) from private.website_requests w where w.created_at>now()-interval '10 minutes')>=100
      or (select count(*) from private.website_requests w where w.created_at>now()-interval '10 minutes' and lower(w.submission->>'contact')=lower($3->>'contact'))>=3 then
     return '{"limited":true}';
   end if;
   insert into private.website_requests(request_id,source_hash,submission) values($1,$2,$3) returning * into saved;
 end if;
 return jsonb_build_object('id',saved.id,'notified',saved.notified_at is not null);
end $$;
create function public.website_notified(capture_id uuid) returns void language sql security definer set search_path='' as $$
 update private.website_requests set notified_at=now() where id=$1 and notified_at is null;
$$;
create function public.website_paypal_event(event_id text,event_kind text) returns void language sql security definer set search_path='' as $$
 insert into private.website_paypal_events values($1,$2,now()) on conflict do nothing;
$$;
revoke all on function public.website_capture(uuid,text,jsonb),public.website_notified(uuid),public.website_paypal_event(text,text) from public,anon,authenticated;
grant execute on function public.website_capture(uuid,text,jsonb),public.website_notified(uuid),public.website_paypal_event(text,text) to service_role;
commit;
