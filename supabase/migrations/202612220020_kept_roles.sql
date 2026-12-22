-- The job index lives outside this database. One of its roles is stored here only when a signed-in
-- person saves it, so their shortlist and tracker keep working after the advert is gone.
-- "repeated_listing" already keeps a row out of search, maps, the Directory and every metric.
set lock_timeout='2s';
alter table ezjobs.jobs drop constraint jobs_source_provider_check,
 add constraint jobs_source_provider_check check(source_provider in ('greenhouse','lever','ashby','workable','smartrecruiters',
  'workday','recruitee','breezy','teamtailor','bamboohr','personio','index')) not valid;
alter table ezjobs.jobs validate constraint jobs_source_provider_check;

create table ezjobs.kept_roles (
 user_id uuid not null references auth.users on delete cascade,
 job_id text not null references ezjobs.jobs on delete cascade,
 kept_at timestamptz not null default now(), primary key(user_id,job_id)
);
create index kept_roles_job on ezjobs.kept_roles(job_id);
create index kept_roles_at on ezjobs.kept_roles(kept_at);
alter table ezjobs.kept_roles enable row level security;
revoke all on ezjobs.kept_roles from public,anon,authenticated;
grant all on ezjobs.kept_roles to service_role;

-- The server calls this after it has checked who is asking and read the role from the index itself.
create function public.ezjobs_keep_role(p_user uuid,p_role jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_id text:=p_role->>'id'; v_company text:=p_role#>>'{company,id}'; v_country text:=p_role->>'listing_country';
begin
 if p_user is null or not exists(select 1 from auth.users where id=p_user) then
  raise exception using errcode='42501',message='Sign in to save roles';
 end if;
 if v_id is null or v_id !~ '^[a-z0-9][a-z0-9-]{0,79}-x[0-9a-f]{12}$' or v_company is null or v_country is null
  or pg_catalog.octet_length(p_role::text)>20000 then
  raise exception using errcode='22023',message='This role cannot be saved';
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,48217));
 if not exists(select 1 from ezjobs.jobs where id=v_id) then
  if (select count(*) from ezjobs.kept_roles where user_id=p_user and kept_at>now()-interval '1 day')>=100
   or (select count(*) from ezjobs.kept_roles where kept_at>now()-interval '1 day')>=2000 then
   raise exception using errcode='PT429',message='Too many roles were saved today. Try again tomorrow';
  end if;
  insert into ezjobs.countries(code,name) values(v_country,p_role->>'country_name') on conflict do nothing;
  insert into ezjobs.companies(id,name,website,mark)
   values(v_company,p_role#>>'{company,name}',p_role#>>'{company,website}',coalesce(p_role#>>'{company,mark}','')) on conflict do nothing;
  insert into ezjobs.jobs(id,company_id,title,team,workplace,seniority,salary_min,salary_max,currency,location_label,description,
   source_provider,source_board,source_job_id,source_url,published_at,posted_precision,location_scope,listing_country,repeated_listing)
  values(v_id,v_company,left(p_role->>'title',240),coalesce(nullif(p_role->>'team',''),'Operations'),p_role->>'workplace',coalesce(p_role->>'seniority',''),
   (p_role->>'salary_min')::integer,(p_role->>'salary_max')::integer,p_role->>'currency',p_role->>'location_label',left(p_role->>'excerpt',2000),
   'index',v_company,v_id,p_role->>'source_url',(p_role->>'published_at')::timestamptz,p_role->>'posted_precision','regional',v_country,true)
  on conflict do nothing;
 end if;
 insert into ezjobs.kept_roles(user_id,job_id) values(p_user,v_id) on conflict do nothing;
 return pg_catalog.jsonb_build_object('kept',true);
end $$;
revoke all on function public.ezjobs_keep_role(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.ezjobs_keep_role(uuid,jsonb) to service_role;

create or replace function public.ezjobs_maintain(p_limit integer default 500) returns jsonb
language plpgsql security definer set search_path='' as $$
declare receipts integer; roles integer; runs integer; begin
 if p_limit<1 or p_limit>2000 then raise exception 'Invalid maintenance batch';end if;
 with target as (select user_id,request_id from ezjobs.mutation_receipts where created_at<now()-interval '7 days' order by created_at limit p_limit for update skip locked)
 delete from ezjobs.mutation_receipts r using target t where r.user_id=t.user_id and r.request_id=t.request_id;get diagnostics receipts=row_count;
 -- No feed confirms a kept role, so it stops counting as open 45 days after it was posted.
 -- It was at most 21 days old when it was saved.
 update ezjobs.jobs j set status='closed',updated_at=now()
 where j.id in (select k.job_id from ezjobs.kept_roles k where k.kept_at<now()-interval '23 days' order by k.kept_at desc limit p_limit)
  and j.source_provider='index' and j.status='open' and j.published_at<now()-interval '45 days';
 with target as (select j.id from ezjobs.jobs j where j.status='closed' and j.updated_at<now()-interval '30 days' and not exists(select 1 from ezjobs.applications a where a.job_id=j.id) and not exists(select 1 from ezjobs.role_preferences p where p.job_id=j.id) order by j.updated_at limit p_limit for update skip locked)
 delete from ezjobs.jobs j using target t where j.id=t.id;get diagnostics roles=row_count;
 with target as (select id from ezjobs.ingestion_runs where finished_at<now()-interval '30 days' order by finished_at,id limit p_limit for update skip locked)
 delete from ezjobs.ingestion_runs r using target t where r.id=t.id;get diagnostics runs=row_count;
 return pg_catalog.jsonb_build_object('receipts',receipts,'unreferenced_closed_roles',roles,'old_source_runs',runs);
end $$;
