-- Fresh roles and a live feed (21 October 2026).
-- Discovery shows roles posted in the last 14 days only. Employer boards are read on a cadence
-- set by how actively they post, an unchanged board is confirmed without rewriting its roles,
-- and clients can ask cheaply whether anything new has arrived.

-- 1. Boards found broken while auditing the collector.
-- Deliveroo's registry row pointed at a duplicate company, so every snapshot collided with the
-- roles held for the original company and was rejected from 18 October.
update ezjobs.sources set company_id='deliveroo' where id='greenhouse:deliveroo';
delete from ezjobs.source_offices where source_id='greenhouse:deliveroo';
insert into ezjobs.source_offices(source_id,office_id)
select 'greenhouse:deliveroo','london-deliveroo'
where exists(select 1 from ezjobs.offices where id='london-deliveroo') and exists(select 1 from ezjobs.sources where id='greenhouse:deliveroo')
on conflict do nothing;
delete from ezjobs.job_offices where office_id='london-greenhouse-deliveroo';
delete from ezjobs.offices o where o.id='london-greenhouse-deliveroo'
 and not exists(select 1 from ezjobs.source_offices so where so.office_id=o.id);
delete from ezjobs.companies c where c.id='greenhouse-deliveroo'
 and not exists(select 1 from ezjobs.jobs j where j.company_id=c.id)
 and not exists(select 1 from ezjobs.sources s where s.company_id=c.id)
 and not exists(select 1 from ezjobs.offices o where o.company_id=c.id);

-- Wayve, Too Good To Go and Amplitude moved from Greenhouse to Ashby (boards checked by hand on
-- 21 October 2026). Postman's Greenhouse board is gone and no replacement was found.
insert into ezjobs.sources(id,company_id,provider,slug,provenance,identity_status)
select v.id,v.company_id,'ashby',v.slug,'Moved from Greenhouse to Ashby; board verified 21 October 2026','curated'
from (values ('ashby:wayve','wayve-ai','wayve'),('ashby:toogoodtogo','greenhouse-toogoodtogo','toogoodtogo'),('ashby:amplitude','amplitude-com','amplitude')) v(id,company_id,slug)
where exists(select 1 from ezjobs.companies c where c.id=v.company_id)
on conflict do nothing;
insert into ezjobs.source_offices(source_id,office_id)
select 'ashby:'||split_part(so.source_id,':',2),so.office_id from ezjobs.source_offices so
where so.source_id in ('greenhouse:wayve','greenhouse:toogoodtogo','greenhouse:amplitude')
 and exists(select 1 from ezjobs.sources s where s.id='ashby:'||split_part(so.source_id,':',2))
on conflict do nothing;
update ezjobs.sources set enabled=false,lease_token=null,lease_expires_at=null,last_error='board_moved'
where id in ('greenhouse:wayve','greenhouse:toogoodtogo','greenhouse:amplitude','greenhouse:postman');
update ezjobs.companies set website='https://www.toogoodtogo.com/'
where id='greenhouse-toogoodtogo' and website like 'https://job-boards.greenhouse.io/%';

-- 2. Unchanged boards. The collector fingerprints the raw feed; a matching fingerprint means
-- nothing to rewrite. Changing a board's offices forgets the fingerprint, so the next read
-- applies the new locations in full.
alter table ezjobs.sources add column if not exists feed_hash text check (feed_hash ~ '^[a-f0-9]{64}$');
create index if not exists sources_company on ezjobs.sources(company_id) where enabled;
create function ezjobs.forget_feed_hash() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op in ('UPDATE','DELETE') then update ezjobs.sources set feed_hash=null where id=old.source_id; end if;
 if tg_op in ('INSERT','UPDATE') then update ezjobs.sources set feed_hash=null where id=new.source_id; end if;
 return null;
end $$;
revoke all on function ezjobs.forget_feed_hash() from public,anon,authenticated;
create trigger source_offices_forget_hash after insert or update or delete on ezjobs.source_offices
for each row execute function ezjobs.forget_feed_hash();

-- 3. Cadence. Boards with a role from the last three days are read hourly, boards with any role
-- from the last fortnight every two hours, and quiet boards every six. A few minutes of jitter
-- keeps reads from bunching.
create function ezjobs.poll_interval(p_provider text,p_slug text) returns interval
language sql volatile security definer set search_path='' as $$
 select case
  when exists(select 1 from ezjobs.jobs j where j.source_provider=p_provider and j.source_board=p_slug and j.status='open' and not j.is_illustrative and j.published_at>=now()-interval '3 days') then interval '1 hour'
  when exists(select 1 from ezjobs.jobs j where j.source_provider=p_provider and j.source_board=p_slug and j.status='open' and not j.is_illustrative and j.published_at>=now()-interval '14 days') then interval '2 hours'
  else interval '6 hours' end
  + pg_catalog.make_interval(mins=>(pg_catalog.random()*8)::integer)
$$;
revoke all on function ezjobs.poll_interval(text,text) from public,anon,authenticated;

create or replace function public.ezjobs_claim_sources(p_limit integer default 12) returns jsonb
language plpgsql security definer set search_path='' as $$
declare token uuid:=gen_random_uuid(); result jsonb; begin
 if p_limit is null or p_limit<1 or p_limit>60 then raise exception 'Claim up to 60 sources'; end if;
 with wanted as (select id from ezjobs.sources where enabled and next_poll_at<=now() and (lease_expires_at is null or lease_expires_at<now()) order by next_poll_at,id limit p_limit for update skip locked), claimed as (
  update ezjobs.sources s set lease_token=token,lease_expires_at=now()+interval '2 minutes' from wanted w where s.id=w.id returning s.*)
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',s.id,'provider',s.provider,'slug',s.slug,'company_id',s.company_id,'company_name',c.name,'website',c.website,'lease',token,'feed_hash',s.feed_hash,
 'locations',(select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('office_id',o.id,'city_id',ct.id,'name',ct.name,'country',co.name,'country_code',co.code)),'[]'::jsonb) from ezjobs.source_offices so join ezjobs.offices o on o.id=so.office_id join ezjobs.cities ct on ct.id=o.city_id join ezjobs.countries co on co.code=ct.country_code where so.source_id=s.id and ct.enabled and co.enabled))),'[]'::jsonb)
 into result from claimed s join ezjobs.companies c on c.id=s.company_id;
 return result;
end $$;

drop function public.ezjobs_reconcile_source(text,uuid,jsonb,integer,timestamptz,uuid);
create function public.ezjobs_reconcile_source(p_source_id text,p_lease uuid,p_jobs jsonb,p_fetched_count integer,p_started_at timestamptz,p_run uuid,p_feed_hash text default null) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='25s' as $$
declare s ezjobs.sources; ids text[]; n integer; closed integer:=0; begin
 select * into s from ezjobs.sources where id=p_source_id for update;
 if exists(select 1 from ezjobs.ingestion_runs where id=p_run and provider=s.provider and board=s.slug and status='success') then return pg_catalog.jsonb_build_object('already_applied',true); end if;
 if s.id is null or not s.enabled or p_lease is null or s.lease_token is distinct from p_lease or s.lease_expires_at<now() then raise exception using errcode='PT409',message='The source lease expired'; end if;
 if p_started_at is null or p_started_at>now()+interval '1 minute' or s.last_ok_at>p_started_at then raise exception using errcode='PT409',message='A newer source snapshot exists'; end if;
 if p_feed_hash is not null and p_feed_hash!~'^[a-f0-9]{64}$' then raise exception 'Invalid source fingerprint'; end if;
 if pg_catalog.jsonb_typeof(p_jobs)<>'array' or pg_catalog.jsonb_array_length(p_jobs)>3000 or p_fetched_count<pg_catalog.jsonb_array_length(p_jobs) or pg_catalog.octet_length(p_jobs::text)>20000000 then raise exception 'Invalid source snapshot'; end if;
 select coalesce(array_agg(j->>'id'),'{}'::text[]) into ids from pg_catalog.jsonb_array_elements(p_jobs) j;
 n:=pg_catalog.cardinality(ids);
 if exists(select 1 from pg_catalog.jsonb_array_elements(p_jobs)j where pg_catalog.jsonb_typeof(j->'office_ids') is distinct from 'array' or pg_catalog.jsonb_array_length(j->'office_ids')=0 or exists(select 1 from pg_catalog.jsonb_array_elements_text(j->'office_ids')o where not exists(select 1 from ezjobs.source_offices where source_id=s.id and office_id=o))) then raise exception 'Invalid role location'; end if;
 if n<>(select count(distinct id) from unnest(ids)id) or exists(select 1 from pg_catalog.jsonb_array_elements(p_jobs)j where nullif(j->>'id','') is null or nullif(j->>'source_job_id','') is null or nullif(j->>'title','') is null or j->>'source_url'!~'^https://') then raise exception 'Incomplete role identity'; end if;
 if exists(select 1 from ezjobs.jobs where id=any(ids) and (company_id<>s.company_id or source_provider<>s.provider or source_board<>s.slug)) then raise exception 'Source identity collision'; end if;
 if n=0 and (s.open_count>0 or exists(select 1 from ezjobs.jobs where source_provider=s.provider and source_board=s.slug and status='open')) and s.empty_observations<1 then
  update ezjobs.sources set empty_observations=empty_observations+1,last_polled_at=now(),next_poll_at=now()+interval '15 minutes',lease_token=null,lease_expires_at=null,last_error='empty_snapshot_pending_confirmation' where id=s.id;
  return pg_catalog.jsonb_build_object('accepted',0,'closed',0,'awaiting_confirmation',true);
 end if;
 insert into ezjobs.jobs as existing(id,company_id,title,team,department,workplace,seniority,salary_min,salary_max,currency,location_label,description,search_text,source_provider,source_board,source_job_id,source_url,published_at,posted_precision,fetched_at,status)
 select j.id,s.company_id,j.title,j.team,j.department,j.workplace,j.seniority,j.salary_min,j.salary_max,j.currency,j.location_label,j.description,j.search_text,s.provider,s.slug,j.source_job_id,j.source_url,j.published_at,j.posted_precision,p_started_at,'open'
 from pg_catalog.jsonb_to_recordset(p_jobs) as j(id text,title text,team text,department text,workplace text,seniority text,salary_min integer,salary_max integer,currency text,location_label text,description text,search_text text,source_job_id text,source_url text,published_at timestamptz,posted_precision text)
 on conflict(id) do update set title=excluded.title,team=excluded.team,department=excluded.department,workplace=excluded.workplace,seniority=excluded.seniority,salary_min=excluded.salary_min,salary_max=excluded.salary_max,currency=excluded.currency,location_label=excluded.location_label,description=excluded.description,search_text=excluded.search_text,source_url=excluded.source_url,published_at=case when excluded.posted_precision='unknown' then existing.published_at else excluded.published_at end,posted_precision=excluded.posted_precision,updated_at=now(),status='open'
 where (existing.title,existing.team,existing.department,existing.workplace,existing.seniority,existing.salary_min,existing.salary_max,existing.currency,existing.location_label,existing.description,existing.search_text,existing.source_url,existing.published_at,existing.posted_precision,existing.status)
 is distinct from (excluded.title,excluded.team,excluded.department,excluded.workplace,excluded.seniority,excluded.salary_min,excluded.salary_max,excluded.currency,excluded.location_label,excluded.description,excluded.search_text,excluded.source_url,case when excluded.posted_precision='unknown' then existing.published_at else excluded.published_at end,excluded.posted_precision,'open');
 -- Unchanged descriptions keep their stored text/vector. Refresh evidence separately.
 update ezjobs.jobs set fetched_at=p_started_at where id=any(ids) and source_provider=s.provider and source_board=s.slug and fetched_at is distinct from p_started_at;
 -- Locations are the current source assignment, not an append-only union.
 delete from ezjobs.job_offices jo using pg_catalog.jsonb_array_elements(p_jobs) j where jo.job_id=j->>'id' and not (j->'office_ids' ? jo.office_id);
 insert into ezjobs.job_offices(job_id,office_id) select j->>'id',office from pg_catalog.jsonb_array_elements(p_jobs) j cross join lateral pg_catalog.jsonb_array_elements_text(j->'office_ids') office where exists(select 1 from ezjobs.source_offices where source_id=s.id and office_id=office) on conflict do nothing;
 -- Expand the incoming identity array once; never reparse JSON per existing row.
 update ezjobs.jobs set status='closed',updated_at=now() where source_provider=s.provider and source_board=s.slug and status='open' and id<>all(ids);
 get diagnostics closed=row_count;
 update ezjobs.sources set last_ok_at=p_started_at,last_polled_at=now(),next_poll_at=now()+ezjobs.poll_interval(s.provider,s.slug),fail_streak=0,empty_observations=0,last_error=null,status=case when n>0 then 'live' else 'empty' end,open_count=n,feed_hash=p_feed_hash,lease_token=null,lease_expires_at=null where id=s.id;
 insert into ezjobs.ingestion_runs(id,provider,board,started_at,finished_at,status,fetched_count,accepted_count) values(p_run,s.provider,s.slug,p_started_at,now(),'success',p_fetched_count,n);
 return pg_catalog.jsonb_build_object('accepted',n,'closed',closed,'fetched',p_fetched_count);
end $$;
revoke all on function public.ezjobs_reconcile_source(text,uuid,jsonb,integer,timestamptz,uuid,text) from public,anon,authenticated;
grant execute on function public.ezjobs_reconcile_source(text,uuid,jsonb,integer,timestamptz,uuid,text) to service_role;

-- A board whose fingerprint matches its last accepted snapshot: confirm its roles are still
-- listed and schedule the next read, without rewriting role rows.
create function public.ezjobs_touch_source(p_source_id text,p_lease uuid,p_feed_hash text,p_started_at timestamptz,p_run uuid) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='10s' as $$
declare s ezjobs.sources; begin
 select * into s from ezjobs.sources where id=p_source_id for update;
 if exists(select 1 from ezjobs.ingestion_runs where id=p_run and provider=s.provider and board=s.slug and status='success') then return pg_catalog.jsonb_build_object('already_applied',true); end if;
 if s.id is null or not s.enabled or p_lease is null or s.lease_token is distinct from p_lease or s.lease_expires_at<now() then raise exception using errcode='PT409',message='The source lease expired'; end if;
 if p_started_at is null or p_started_at>now()+interval '1 minute' or s.last_ok_at>p_started_at then raise exception using errcode='PT409',message='A newer source snapshot exists'; end if;
 if s.feed_hash is null or p_feed_hash is distinct from s.feed_hash or s.last_ok_at is null then raise exception using errcode='PT409',message='The source needs a full snapshot'; end if;
 update ezjobs.jobs set fetched_at=p_started_at where source_provider=s.provider and source_board=s.slug and status='open' and fetched_at<p_started_at;
 update ezjobs.sources set last_ok_at=p_started_at,last_polled_at=now(),next_poll_at=now()+ezjobs.poll_interval(s.provider,s.slug),fail_streak=0,empty_observations=0,last_error=null,lease_token=null,lease_expires_at=null where id=s.id;
 insert into ezjobs.ingestion_runs(id,provider,board,started_at,finished_at,status,fetched_count,accepted_count) values(p_run,s.provider,s.slug,p_started_at,now(),'success',s.open_count,s.open_count);
 return pg_catalog.jsonb_build_object('unchanged',true,'open',s.open_count);
end $$;
revoke all on function public.ezjobs_touch_source(text,uuid,text,timestamptz,uuid) from public,anon,authenticated;
grant execute on function public.ezjobs_touch_source(text,uuid,text,timestamptz,uuid) to service_role;

-- 4. Discovery shows roles posted in the last 14 days. posted_days narrows that to 1, 3 or 7 days
-- for roles with a known posting date; posted_week stays as the 7 day alias for older clients.
create or replace function ezjobs._eligible(p_options jsonb) returns table(id text,score numeric)
language plpgsql stable security definer set search_path='' as $function$
declare city text:=coalesce(p_options->>'city','london'); query text:=coalesce(p_options->>'query',''); sort text:=coalesce(p_options->>'sort','recent'); west float8:=(p_options->>'west')::float8; south float8:=(p_options->>'south')::float8; east float8:=(p_options->>'east')::float8; north float8:=(p_options->>'north')::float8;
 roles text[]:='{}'; want_sector text:=nullif(p_options->>'sector',''); intent boolean; tsq tsquery; posted_days integer;
begin
 if pg_catalog.jsonb_typeof(p_options)<>'object' or pg_catalog.octet_length(p_options::text)>2500 or length(query)>160 or length(city)>80 or sort not in ('recent','salary') then raise exception using errcode='22023',message='Invalid search options'; end if;
 if num_nonnulls(west,south,east,north) not in (0,4) or (west is not null and (west not between -180 and 180 or east not between -180 and 180 or south not between -85 and 85 or north not between -85 and 85 or south>north)) then raise exception using errcode='22023',message='Invalid map bounds'; end if;
 if p_options ? 'roles' then
  if pg_catalog.jsonb_typeof(p_options->'roles')<>'array' or pg_catalog.jsonb_array_length(p_options->'roles')>16 then raise exception using errcode='22023',message='Invalid roles'; end if;
  select coalesce(array_agg(lower(r)),'{}') into roles from pg_catalog.jsonb_array_elements_text(p_options->'roles') r;
  if exists(select 1 from pg_catalog.unnest(roles) r where r !~ '^[a-z0-9][a-z0-9 &-]{0,40}$') then raise exception using errcode='22023',message='Invalid roles'; end if;
 end if;
 if want_sector is not null and not exists(select 1 from ezjobs.sector_terms t where t.sector=want_sector) then raise exception using errcode='22023',message='Invalid sector'; end if;
 if coalesce(p_options->>'posted_days','')<>'' then
  if p_options->>'posted_days' not in ('1','3','7','14') then raise exception using errcode='22023',message='Invalid posting window'; end if;
  posted_days:=(p_options->>'posted_days')::integer;
 elsif coalesce((p_options->>'posted_week')::boolean,false) then posted_days:=7;
 end if;
 if posted_days=14 then posted_days:=null; end if;
 intent := cardinality(roles)>0 or want_sector is not null;
 if query<>'' then tsq := pg_catalog.websearch_to_tsquery('english'::regconfig,query); end if;
 return query select j.id,
  case when sort='salary' then coalesce(j.salary_min,-1)::numeric
   else extract(epoch from j.published_at)::numeric
    + case when query<>'' and pg_catalog.to_tsvector('english'::regconfig, j.title) @@ tsq then 10000000000 else 0 end
  end
 from ezjobs.jobs j
 where j.status='open' and not j.is_illustrative and j.fetched_at>=now()-interval '3 days'
 and j.published_at>=now()-interval '14 days'
 and (posted_days is null or (j.posted_precision<>'unknown' and j.published_at>=now()-pg_catalog.make_interval(days=>posted_days)))
 and (nullif(p_options->>'company','') is null or j.company_id=p_options->>'company')
 and (cardinality(roles)=0 or exists(select 1 from pg_catalog.unnest(roles) r where j.title ~* ('\m' || r)))
 and (want_sector is null or exists(select 1 from ezjobs.company_sectors cs where cs.company_id=j.company_id and cs.sector=want_sector))
 and (query='' or intent or j.search_document @@ tsq) and (query='' or not intent or pg_catalog.to_tsvector('english'::regconfig, j.search_text || ' ' || j.team) @@ tsq)
 and (nullif(p_options->>'team','') is null or j.team=p_options->>'team')
 and (nullif(p_options->>'workplace','') is null or j.workplace=p_options->>'workplace')
 and (nullif(p_options->>'min_salary','') is null or j.salary_min>=(p_options->>'min_salary')::integer)
 and (not coalesce((p_options->>'senior_only')::boolean,false) or j.seniority='Senior')
 and (nullif(p_options->>'stage','') is null or exists(select 1 from ezjobs.companies c where c.id=j.company_id and c.stage=p_options->>'stage'))
 and not exists(select 1 from ezjobs.sources s where s.provider=j.source_provider and s.slug=j.source_board and not s.enabled)
 and exists(select 1 from ezjobs.job_offices jo join ezjobs.offices o on o.id=jo.office_id join ezjobs.cities c on c.id=o.city_id join ezjobs.countries co on co.code=c.country_code where jo.job_id=j.id and (not coalesce((p_options->>'located_only')::boolean,false) or o.location_precision<>'city') and c.id=city and c.enabled and co.enabled and (west is null or case when west<=east then o.coordinates<@pg_catalog.box(pg_catalog.point(west,south),pg_catalog.point(east,north)) else o.coordinates<@pg_catalog.box(pg_catalog.point(west,south),pg_catalog.point(180,north)) or o.coordinates<@pg_catalog.box(pg_catalog.point(-180,south),pg_catalog.point(east,north)) end));
end $function$;

-- 5. Role payloads carry when EzJobs first saw the role and the employer's job portal.
create function ezjobs.careers_url(p_company text) returns text
language sql stable security definer set search_path='' as $$
 select case s.provider
  when 'greenhouse' then 'https://job-boards.greenhouse.io/'||s.slug
  when 'lever' then 'https://jobs.lever.co/'||s.slug
  when 'ashby' then 'https://jobs.ashbyhq.com/'||s.slug
  when 'workable' then 'https://apply.workable.com/'||s.slug||'/'
  when 'smartrecruiters' then 'https://careers.smartrecruiters.com/'||s.slug
  when 'recruitee' then 'https://'||s.slug||'.recruitee.com/'
  when 'breezy' then 'https://'||s.slug||'.breezy.hr/'
  when 'workday' then 'https://'||split_part(s.slug,'/',1)||'.'||coalesce(nullif(split_part(s.slug,'/',3),''),'wd1')||'.myworkdayjobs.com/'||split_part(s.slug,'/',2)
  end
 from ezjobs.sources s where s.company_id=p_company and s.enabled order by s.open_count desc,s.id limit 1
$$;
revoke all on function ezjobs.careers_url(text) from public,anon,authenticated;

create or replace function ezjobs._job(p_id text,p_full boolean default false) returns jsonb
language sql stable security definer set search_path='' as $$
 select pg_catalog.jsonb_build_object('id',j.id,'title',j.title,'team',j.team,'department',j.department,'workplace',j.workplace,'seniority',j.seniority,
 'salary_min',j.salary_min,'salary_max',j.salary_max,'currency',j.currency,'published_at',j.published_at,'posted_precision',j.posted_precision,'first_seen_at',j.first_seen_at,'source_url',j.source_url,
 'fetched_at',j.fetched_at,'status',j.status,'location_label',j.location_label,'excerpt',left(j.description,480),'description',case when p_full then j.description else null end,
 'company',(select pg_catalog.jsonb_build_object('id',c.id,'name',c.name,'website',c.website,'careers_url',ezjobs.careers_url(c.id),'industry',c.industry,'stage',c.stage,'size',c.size,'description',c.description,'brand_color',c.brand_color,'brand_ink',c.brand_ink,'mark',c.mark) from ezjobs.companies c where c.id=j.company_id),
 'offices',(select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',o.id,'city_id',o.city_id,'area',o.area,'lat',o.lat,'lng',o.lng,'location_precision',o.location_precision)),'[]'::jsonb) from ezjobs.job_offices jo join ezjobs.offices o on o.id=jo.office_id where jo.job_id=j.id))
 from ezjobs.jobs j where j.id=p_id and not j.is_illustrative
$$;

-- 6. The feed pulse: a small, cacheable answer to "has anything changed?". version moves when any
-- role is added, edited or closed; recent lists when the newest roles were first seen, so a client
-- can count what arrived after it loaded without sending its own time.
create function public.ezjobs_pulse(p_city text default 'london') returns jsonb
language plpgsql stable security definer set search_path='' set statement_timeout='5s' as $$
declare result jsonb; begin
 if p_city is null or length(p_city)>80 then raise exception using errcode='22023',message='Invalid city'; end if;
 with eligible as materialized (select e.id from ezjobs._eligible(pg_catalog.jsonb_build_object('city',p_city)) e),
 roles as materialized (select j.published_at,j.posted_precision,j.first_seen_at from eligible e join ezjobs.jobs j on j.id=e.id)
 select pg_catalog.jsonb_build_object(
  'checked_at',now(),
  'version',(select coalesce(floor(extract(epoch from max(j.updated_at)))::bigint,0) from ezjobs.jobs j),
  'collected_at',(select max(s.last_ok_at) from ezjobs.sources s where s.enabled),
  'fresh_roles',(select count(*) from roles),
  'posted_today',(select count(*) from roles where posted_precision<>'unknown' and published_at>=now()-interval '24 hours'),
  'newest_posted_at',(select max(published_at) from roles where posted_precision<>'unknown'),
  'recent',(select coalesce(pg_catalog.jsonb_agg(floor(extract(epoch from r.first_seen_at))::bigint order by r.first_seen_at desc),'[]'::jsonb) from (select first_seen_at from roles order by first_seen_at desc limit 100) r)
 ) into result;
 return result;
end $$;
revoke all on function public.ezjobs_pulse(text) from public;
grant execute on function public.ezjobs_pulse(text) to anon,authenticated,service_role;

-- 7. The Monzo and Deliveroo only ingestion path was replaced by the source registry and is unused.
drop function if exists public.ezjobs_ingest(text,jsonb,integer,timestamptz,uuid);
