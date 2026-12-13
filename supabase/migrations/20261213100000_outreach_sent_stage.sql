begin;
-- Keep historical Contacted records; new confirmed Gmail sends use this stage.
alter type public.pipeline_status add value if not exists 'Outreach Sent' after 'Contacted';
commit;
