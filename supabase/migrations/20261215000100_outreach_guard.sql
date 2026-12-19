begin;
create or replace function private.seed_growth_review() returns trigger language plpgsql security definer set search_path='' as $$
declare review uuid; b public.businesses;
begin
 insert into public.growth_reviews(organization_id,lead_id) values(new.organization_id,new.id) returning id into review;
 insert into public.growth_review_points(organization_id,review_id,pillar) select new.organization_id,review,p from unnest(array['Digital Presence','Social Presence','Customer Growth']) p;
 select * into b from public.businesses where id=new.business_id and organization_id=new.organization_id;
 insert into public.outreach_drafts(organization_id,lead_id,email_draft,call_script) values(new.organization_id,new.id,
 'Hi '||b.name||E' team,\n\nI’m with iRRELEVANT CO. We help service businesses present their work and make it easier for prospective customers to get in touch. I’m reaching out to learn about your '||b.industry||' business in '||b.location||E'. Would you be open to a short conversation about your current priorities?',
 'Hi, I’m with iRRELEVANT CO. Am I speaking with the person who looks after '||b.name||'’s website or customer inquiries? I’d like to learn about your priorities before suggesting any work. Is there a good time for a brief conversation?');
 return new;
end;
$$;
revoke all on function private.seed_growth_review() from public;

-- Keep existing records and approval hashes intact. Reject new unresolved text
-- even if a client invokes an RPC directly.
create or replace function private.guard_draft_text() returns trigger language plpgsql set search_path='' as $$
declare content text;
begin
 if tg_table_name='outreach_drafts' then
   content:=concat_ws(E'\n',new.email_subject,new.email_draft,new.call_script);
 else
   content:=concat_ws(E'\n',new.subject,new.body);
 end if;
 if content ~ '\[[^]]+\]|\{\{[^}]+\}\}' then
   raise exception 'Replace all placeholders before saving or approving.';
 end if;
 return new;
end;
$$;
revoke all on function private.guard_draft_text() from public;
create or replace trigger guard_draft_text before insert or update of email_subject,email_draft,call_script on public.outreach_drafts for each row execute function private.guard_draft_text();
create or replace trigger guard_delivery_text before insert or update of subject,body,approved_payload_hash on public.email_deliveries for each row execute function private.guard_draft_text();
commit;
