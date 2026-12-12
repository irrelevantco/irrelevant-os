begin;
alter table public.workspace_blueprints add column identity jsonb not null default '{"website":"","socials":[],"reviewed":false}'::jsonb check(jsonb_typeof(identity)='object' and octet_length(identity::text)<=5000);
notify pgrst,'reload schema';
commit;
