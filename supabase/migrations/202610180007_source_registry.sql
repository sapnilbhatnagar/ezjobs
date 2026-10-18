-- One platform catalogue, independently scheduled employer boards and office links.
create table ezjobs.sources (
 id text primary key,company_id text not null references ezjobs.companies,provider text not null,slug text not null,
 provenance text not null,identity_status text not null default 'curated',enabled boolean not null default true,
 status text not null default 'pending' check(status in ('pending','live','empty','retry')),
 next_poll_at timestamptz not null default now(),last_polled_at timestamptz,last_ok_at timestamptz,
 fail_streak integer not null default 0,empty_observations integer not null default 0,last_error text,
 lease_token uuid,lease_expires_at timestamptz,open_count integer not null default 0,
 unique(provider,slug)
);
create index sources_due on ezjobs.sources(next_poll_at,id) where enabled;
create table ezjobs.source_offices(source_id text not null references ezjobs.sources on delete cascade,office_id text not null references ezjobs.offices,primary key(source_id,office_id));
create index source_offices_reverse on ezjobs.source_offices(office_id,source_id);
alter table ezjobs.sources enable row level security;
alter table ezjobs.source_offices enable row level security;
revoke all on ezjobs.sources,ezjobs.source_offices from public,anon,authenticated;
grant all on ezjobs.sources,ezjobs.source_offices to service_role;
alter table ezjobs.offices add column source_reference text;
alter table ezjobs.jobs drop constraint jobs_source_provider_check;
alter table ezjobs.jobs add constraint jobs_source_provider_check check(source_provider in ('greenhouse','lever','ashby','workable','smartrecruiters','workday','recruitee','breezy'));
alter table ezjobs.jobs add column posted_precision text not null default 'unknown' check(posted_precision in ('exact','day','unknown'));
alter table ezjobs.jobs add column first_seen_at timestamptz not null default now();
create function public.ezjobs_seed_registry(p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare item jsonb; source jsonb; begin
 if pg_catalog.jsonb_typeof(p_data)<>'object' or pg_catalog.jsonb_array_length(p_data->'sources')>2000 then raise exception 'Invalid source registry'; end if;
 insert into ezjobs.companies(id,name,website,description,industry,brand_color,brand_ink,mark)
 select r.id,r.name,r.website,r.description,r.industry,r.brand_color,r.brand_ink,r.mark from pg_catalog.jsonb_to_recordset(p_data->'companies') as r(id text,name text,website text,description text,industry text,brand_color text,brand_ink text,mark text)
 on conflict(id) do nothing;
 insert into ezjobs.offices(id,company_id,city_id,area,address,lat,lng,location_precision,source_reference)
 select r.id,r.company_id,r.city_id,r.area,r.address,r.lat,r.lng,r.location_precision,r.source_reference from pg_catalog.jsonb_to_recordset(p_data->'offices') as r(id text,company_id text,city_id text,area text,address text,lat float8,lng float8,location_precision text,source_reference text)
 on conflict(id) do update set area=excluded.area,address=excluded.address,lat=excluded.lat,lng=excluded.lng,location_precision=excluded.location_precision,source_reference=excluded.source_reference where ezjobs.offices.location_precision='city' and excluded.location_precision='approximate';
 insert into ezjobs.sources(id,company_id,provider,slug,provenance,identity_status)
 select r.id,r.company_id,r.provider,r.slug,r.provenance,r.identity_status from pg_catalog.jsonb_to_recordset(p_data->'sources') as r(id text,company_id text,provider text,slug text,provenance text,identity_status text) on conflict(id) do nothing;
 for source in select * from pg_catalog.jsonb_array_elements(p_data->'sources') loop
  insert into ezjobs.source_offices(source_id,office_id) values(source->>'id',(source->>'city_id')||'-'||(source->>'company_id')) on conflict do nothing;
 end loop;
 return pg_catalog.jsonb_build_object('sources',(select count(*) from ezjobs.sources),'companies',(select count(*) from ezjobs.companies));
end $$;
create function public.ezjobs_claim_sources(p_limit integer default 12) returns jsonb
language plpgsql security definer set search_path='' as $$
declare token uuid:=gen_random_uuid(); result jsonb; begin
 if p_limit is null or p_limit<1 or p_limit>32 then raise exception 'Claim up to 32 sources'; end if;
 with wanted as (select id from ezjobs.sources where enabled and next_poll_at<=now() and (lease_expires_at is null or lease_expires_at<now()) order by next_poll_at,id limit p_limit for update skip locked), claimed as (
  update ezjobs.sources s set lease_token=token,lease_expires_at=now()+interval '2 minutes' from wanted w where s.id=w.id returning s.*)
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',s.id,'provider',s.provider,'slug',s.slug,'company_id',s.company_id,'company_name',c.name,'website',c.website,'lease',token,
 'locations',(select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('office_id',o.id,'city_id',ct.id,'name',ct.name,'country',co.name,'country_code',co.code)),'[]'::jsonb) from ezjobs.source_offices so join ezjobs.offices o on o.id=so.office_id join ezjobs.cities ct on ct.id=o.city_id join ezjobs.countries co on co.code=ct.country_code where so.source_id=s.id and ct.enabled and co.enabled))),'[]'::jsonb)
 into result from claimed s join ezjobs.companies c on c.id=s.company_id;
 return result;
end $$;
create function public.ezjobs_finish_source(p_source_id text,p_lease uuid,p_error text default null) returns void
language plpgsql security definer set search_path='' as $$
begin
 update ezjobs.sources set last_polled_at=case when p_error is null then last_polled_at else now() end,
 fail_streak=case when p_error is null then fail_streak else fail_streak+1 end,
 status=case when p_error is null then status else 'retry' end,last_error=case when p_error is null then last_error else left(p_error,100) end,
 next_poll_at=case when p_error is null then next_poll_at else now()+least(interval '24 hours',interval '15 minutes'*power(2,least(fail_streak,7))) end,
 lease_token=null,lease_expires_at=null where id=p_source_id and lease_token=p_lease;
end $$;
create function public.ezjobs_reconcile_source(p_source_id text,p_lease uuid,p_jobs jsonb,p_fetched_count integer,p_started_at timestamptz,p_run uuid) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='25s' as $$
declare s ezjobs.sources; ids text[]; n integer; closed integer:=0; begin
 select * into s from ezjobs.sources where id=p_source_id for update;
 if exists(select 1 from ezjobs.ingestion_runs where id=p_run and provider=s.provider and board=s.slug and status='success') then return pg_catalog.jsonb_build_object('already_applied',true); end if;
 if s.id is null or not s.enabled or p_lease is null or s.lease_token is distinct from p_lease or s.lease_expires_at<now() then raise exception using errcode='PT409',message='The source lease expired'; end if;
 if p_started_at is null or p_started_at>now()+interval '1 minute' or s.last_ok_at>p_started_at then raise exception using errcode='PT409',message='A newer source snapshot exists'; end if;
 if pg_catalog.jsonb_typeof(p_jobs)<>'array' or pg_catalog.jsonb_array_length(p_jobs)>3000 or p_fetched_count<pg_catalog.jsonb_array_length(p_jobs) or pg_catalog.octet_length(p_jobs::text)>20000000 then raise exception 'Invalid source snapshot'; end if;
 select coalesce(array_agg(j->>'id'),'{}'::text[]) into ids from pg_catalog.jsonb_array_elements(p_jobs) j;
 n:=pg_catalog.cardinality(ids);
 if exists(select 1 from pg_catalog.jsonb_array_elements(p_jobs)j where pg_catalog.jsonb_typeof(j->'office_ids') is distinct from 'array' or pg_catalog.jsonb_array_length(j->'office_ids')=0 or exists(select 1 from pg_catalog.jsonb_array_elements_text(j->'office_ids')o where not exists(select 1 from ezjobs.source_offices where source_id=s.id and office_id=o))) then raise exception 'Invalid role location'; end if;
 if n<>(select count(distinct id) from unnest(ids)id) or exists(select 1 from pg_catalog.jsonb_array_elements(p_jobs)j where nullif(j->>'id','') is null or nullif(j->>'source_job_id','') is null or nullif(j->>'title','') is null or j->>'source_url'!~'^https://') then raise exception 'Incomplete role identity'; end if;
 if n=0 and (s.open_count>0 or exists(select 1 from ezjobs.jobs where source_provider=s.provider and source_board=s.slug and status='open')) and s.empty_observations<1 then
  update ezjobs.sources set empty_observations=empty_observations+1,last_polled_at=now(),next_poll_at=now()+interval '15 minutes',lease_token=null,lease_expires_at=null,last_error='empty_snapshot_pending_confirmation' where id=s.id;
  return pg_catalog.jsonb_build_object('accepted',0,'closed',0,'awaiting_confirmation',true);
 end if;
 insert into ezjobs.jobs(id,company_id,title,team,department,workplace,seniority,salary_min,salary_max,currency,location_label,description,search_text,source_provider,source_board,source_job_id,source_url,published_at,posted_precision,fetched_at,status)
 select j.id,s.company_id,j.title,j.team,j.department,j.workplace,j.seniority,j.salary_min,j.salary_max,j.currency,j.location_label,j.description,j.search_text,s.provider,s.slug,j.source_job_id,j.source_url,j.published_at,j.posted_precision,p_started_at,'open'
 from pg_catalog.jsonb_to_recordset(p_jobs) as j(id text,title text,team text,department text,workplace text,seniority text,salary_min integer,salary_max integer,currency text,location_label text,description text,search_text text,source_job_id text,source_url text,published_at timestamptz,posted_precision text)
 on conflict(id) do update set title=excluded.title,team=excluded.team,department=excluded.department,workplace=excluded.workplace,seniority=excluded.seniority,salary_min=excluded.salary_min,salary_max=excluded.salary_max,currency=excluded.currency,location_label=excluded.location_label,description=excluded.description,search_text=excluded.search_text,published_at=case when excluded.posted_precision='unknown' then ezjobs.jobs.published_at else excluded.published_at end,posted_precision=excluded.posted_precision,fetched_at=excluded.fetched_at,updated_at=now(),status='open';
 insert into ezjobs.job_offices(job_id,office_id) select j->>'id',office from pg_catalog.jsonb_array_elements(p_jobs) j cross join lateral pg_catalog.jsonb_array_elements_text(j->'office_ids') office where exists(select 1 from ezjobs.source_offices where source_id=s.id and office_id=office) on conflict do nothing;
 -- Expand the incoming identity array once; never reparse JSON per existing row.
 update ezjobs.jobs set status='closed',updated_at=now() where source_provider=s.provider and source_board=s.slug and status='open' and id<>all(ids);
 get diagnostics closed=row_count;
 update ezjobs.sources set last_ok_at=p_started_at,last_polled_at=now(),next_poll_at=now()+interval '8 hours',fail_streak=0,empty_observations=0,last_error=null,status=case when n>0 then 'live' else 'empty' end,open_count=n,lease_token=null,lease_expires_at=null where id=s.id;
 insert into ezjobs.ingestion_runs(id,provider,board,started_at,finished_at,status,fetched_count,accepted_count) values(p_run,s.provider,s.slug,p_started_at,now(),'success',p_fetched_count,n);
 return pg_catalog.jsonb_build_object('accepted',n,'closed',closed,'fetched',p_fetched_count);
end $$;
revoke all on function public.ezjobs_seed_registry(jsonb),public.ezjobs_claim_sources(integer),public.ezjobs_finish_source(text,uuid,text),public.ezjobs_reconcile_source(text,uuid,jsonb,integer,timestamptz,uuid) from public,anon,authenticated;
grant execute on function public.ezjobs_seed_registry(jsonb),public.ezjobs_claim_sources(integer),public.ezjobs_finish_source(text,uuid,text),public.ezjobs_reconcile_source(text,uuid,jsonb,integer,timestamptz,uuid) to service_role;
