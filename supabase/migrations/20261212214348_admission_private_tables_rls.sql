begin;
-- These tables are unexposed with no client grants. RLS adds a second boundary;
-- only the narrow, authenticated SECURITY DEFINER admission dispatcher accesses them.
alter table private.platform_operators enable row level security;
alter table private.company_admission_config enable row level security;
alter table private.company_sites enable row level security;
alter table private.company_admission_events enable row level security;
commit;
