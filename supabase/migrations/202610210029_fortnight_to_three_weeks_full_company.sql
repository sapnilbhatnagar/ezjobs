-- Three weeks of fresh roles, and the whole company in its sheet (user decisions, 21 October 2026).
-- Discovery shows roles posted in the last 21 days. A company sheet asks for every open role at
-- that company (include_older), fresh first, and a summary of what its own board lists elsewhere.

alter table ezjobs.sources
 add column if not exists board_total integer check (board_total>=0),
 add column if not exists board_places jsonb check (board_places is null or (pg_catalog.jsonb_typeof(board_places)='array' and pg_catalog.jsonb_array_length(board_places)<=12));

create or replace function ezjobs.poll_interval(p_provider text,p_slug text) returns interval
language sql volatile security definer set search_path='' as $$
 select case
  when exists(select 1 from ezjobs.jobs j where j.source_provider=p_provider and j.source_board=p_slug and j.status='open' and not j.is_illustrative and j.published_at>=now()-interval '3 days') then interval '1 hour'
  when exists(select 1 from ezjobs.jobs j where j.source_provider=p_provider and j.source_board=p_slug and j.status='open' and not j.is_illustrative and j.published_at>=now()-interval '21 days') then interval '2 hours'
  else interval '6 hours' end
  + pg_catalog.make_interval(mins=>(pg_catalog.random()*8)::integer)
$$;

create or replace function ezjobs._eligible(p_options jsonb) returns table(id text,score numeric)
language plpgsql stable security definer set search_path='' as $function$
declare city text:=coalesce(p_options->>'city','london'); query text:=coalesce(p_options->>'query',''); sort text:=coalesce(p_options->>'sort','recent'); west float8:=(p_options->>'west')::float8; south float8:=(p_options->>'south')::float8; east float8:=(p_options->>'east')::float8; north float8:=(p_options->>'north')::float8;
 roles text[]:='{}'; want_sector text:=nullif(p_options->>'sector',''); intent boolean; tsq tsquery; posted_days integer;
 -- Older open roles are only for one company's own sheet; discovery stays on three weeks.
 every_age boolean:=coalesce((p_options->>'include_older')::boolean,false) and nullif(p_options->>'company','') is not null;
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
  if p_options->>'posted_days' not in ('1','3','7','14','21') then raise exception using errcode='22023',message='Invalid posting window'; end if;
  posted_days:=(p_options->>'posted_days')::integer;
 elsif coalesce((p_options->>'posted_week')::boolean,false) then posted_days:=7;
 end if;
 if posted_days=21 then posted_days:=null; end if;
 intent := cardinality(roles)>0 or want_sector is not null;
 if query<>'' then tsq := pg_catalog.websearch_to_tsquery('english'::regconfig,query); end if;
 return query select j.id,
  case when sort='salary' then coalesce(j.salary_min,-1)::numeric
   else extract(epoch from j.published_at)::numeric
    + case when query<>'' and pg_catalog.to_tsvector('english'::regconfig, j.title) @@ tsq then 10000000000 else 0 end
  end
 from ezjobs.jobs j
 where j.status='open' and not j.is_illustrative and j.fetched_at>=now()-interval '3 days'
 and (every_age or j.published_at>=now()-interval '21 days')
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

-- What a company sheet says about the whole employer: open roles in the city at any age, how many
-- are fresh, and what its own boards list in total and where.
create function ezjobs.company_summary(p_company text,p_city text) returns jsonb
language sql stable security definer set search_path='' as $$
 select pg_catalog.jsonb_build_object(
  'company_id',p_company,
  'open',(select count(*) from ezjobs._eligible(pg_catalog.jsonb_build_object('city',p_city,'company',p_company,'include_older',true))),
  'fresh',(select count(*) from ezjobs._eligible(pg_catalog.jsonb_build_object('city',p_city,'company',p_company))),
  'board_total',(select sum(s.board_total) from ezjobs.sources s where s.company_id=p_company and s.enabled),
  'places',(select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('place',place,'count',total) order by total desc,place),'[]'::jsonb) from (
   select p->>'place' as place,sum((p->>'count')::integer) as total
   from ezjobs.sources s cross join lateral pg_catalog.jsonb_array_elements(coalesce(s.board_places,'[]'::jsonb)) p
   where s.company_id=p_company and s.enabled group by 1 order by 2 desc,1 limit 6) places))
$$;
revoke all on function ezjobs.company_summary(text,text) from public,anon,authenticated;

create or replace function public.ezjobs_search(p_options jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $function$
declare n integer:=coalesce((p_options->>'limit')::integer,40); before_score numeric:=(p_options->'cursor'->>'score')::numeric; after_id text:=coalesce(p_options->'cursor'->>'id',''); result jsonb;
begin
 if n<1 or n>100 or length(after_id)>180 then raise exception using errcode='22023',message='Invalid search page'; end if;
 with eligible as materialized (select * from ezjobs._eligible(p_options)), page as (select * from eligible where before_score is null or score<before_score or (score=before_score and id>after_id) order by score desc,id limit n+1), returned as (select * from page order by score desc,id limit n)
 select pg_catalog.jsonb_build_object('items',coalesce((select pg_catalog.jsonb_agg(ezjobs._job(r.id) order by r.score desc,r.id) from returned r),'[]'::jsonb),'total',(select count(*) from eligible),'next_cursor',case when (select count(*) from page)>n then (select pg_catalog.jsonb_build_object('score',score,'id',id) from returned order by score,id desc limit 1) else null end,
  'company_summary',case when nullif(p_options->>'company','') is not null and before_score is null then ezjobs.company_summary(p_options->>'company',coalesce(p_options->>'city','london')) end) into result;
 return result;
end $function$;

drop function public.ezjobs_reconcile_source(text,uuid,jsonb,integer,timestamptz,uuid,text);
create function public.ezjobs_reconcile_source(p_source_id text,p_lease uuid,p_jobs jsonb,p_fetched_count integer,p_started_at timestamptz,p_run uuid,p_feed_hash text default null,p_board_total integer default null,p_board_places jsonb default null) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='25s' as $$
declare s ezjobs.sources; ids text[]; n integer; closed integer:=0; begin
 select * into s from ezjobs.sources where id=p_source_id for update;
 if exists(select 1 from ezjobs.ingestion_runs where id=p_run and provider=s.provider and board=s.slug and status='success') then return pg_catalog.jsonb_build_object('already_applied',true); end if;
 if s.id is null or not s.enabled or p_lease is null or s.lease_token is distinct from p_lease or s.lease_expires_at<now() then raise exception using errcode='PT409',message='The source lease expired'; end if;
 if p_started_at is null or p_started_at>now()+interval '1 minute' or s.last_ok_at>p_started_at then raise exception using errcode='PT409',message='A newer source snapshot exists'; end if;
 if p_feed_hash is not null and p_feed_hash!~'^[a-f0-9]{64}$' then raise exception 'Invalid source fingerprint'; end if;
 if p_board_total is not null and (p_board_total<p_fetched_count or p_board_total>100000) then raise exception 'Invalid board total'; end if;
 if p_board_places is not null and (pg_catalog.jsonb_typeof(p_board_places)<>'array' or pg_catalog.jsonb_array_length(p_board_places)>12 or pg_catalog.octet_length(p_board_places::text)>4000) then raise exception 'Invalid board places'; end if;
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
 update ezjobs.sources set last_ok_at=p_started_at,last_polled_at=now(),next_poll_at=now()+ezjobs.poll_interval(s.provider,s.slug),fail_streak=0,empty_observations=0,last_error=null,status=case when n>0 then 'live' else 'empty' end,open_count=n,feed_hash=p_feed_hash,
  board_total=coalesce(p_board_total,board_total),board_places=coalesce(p_board_places,board_places),lease_token=null,lease_expires_at=null where id=s.id;
 insert into ezjobs.ingestion_runs(id,provider,board,started_at,finished_at,status,fetched_count,accepted_count) values(p_run,s.provider,s.slug,p_started_at,now(),'success',p_fetched_count,n);
 return pg_catalog.jsonb_build_object('accepted',n,'closed',closed,'fetched',p_fetched_count);
end $$;
revoke all on function public.ezjobs_reconcile_source(text,uuid,jsonb,integer,timestamptz,uuid,text,integer,jsonb) from public,anon,authenticated;
grant execute on function public.ezjobs_reconcile_source(text,uuid,jsonb,integer,timestamptz,uuid,text,integer,jsonb) to service_role;
