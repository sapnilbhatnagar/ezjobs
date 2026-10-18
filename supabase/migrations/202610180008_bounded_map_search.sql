-- Narrow IDs for filtering/counting. Descriptions are fetched only for a result page.
create function ezjobs._eligible(p_options jsonb) returns table(id text,score numeric)
language plpgsql stable security definer set search_path='' as $$
declare city text:=coalesce(p_options->>'city','london'); query text:=coalesce(p_options->>'query',''); sort text:=coalesce(p_options->>'sort','recent'); west float8:=(p_options->>'west')::float8; south float8:=(p_options->>'south')::float8; east float8:=(p_options->>'east')::float8; north float8:=(p_options->>'north')::float8;
begin
 if pg_catalog.jsonb_typeof(p_options)<>'object' or pg_catalog.octet_length(p_options::text)>2500 or length(query)>160 or length(city)>80 or sort not in ('recent','salary') then raise exception using errcode='22023',message='Invalid search options'; end if;
 if num_nonnulls(west,south,east,north) not in (0,4) or (west is not null and (west not between -180 and 180 or east not between -180 and 180 or south not between -85 and 85 or north not between -85 and 85 or south>north)) then raise exception using errcode='22023',message='Invalid map bounds'; end if;
 return query select j.id,case when sort='salary' then coalesce(j.salary_min,-1)::numeric else extract(epoch from j.published_at) end from ezjobs.jobs j
 where j.status='open' and not j.is_illustrative and j.fetched_at>=now()-interval '3 days'
 and (nullif(p_options->>'company','') is null or j.company_id=p_options->>'company')
 and (query='' or j.search_document@@pg_catalog.websearch_to_tsquery('english'::regconfig,query))
 and (nullif(p_options->>'team','') is null or j.team=p_options->>'team')
 and (nullif(p_options->>'workplace','') is null or j.workplace=p_options->>'workplace')
 and (nullif(p_options->>'min_salary','') is null or j.salary_min>=(p_options->>'min_salary')::integer)
 and (not coalesce((p_options->>'senior_only')::boolean,false) or j.seniority='Senior')
 and (not coalesce((p_options->>'posted_week')::boolean,false) or (j.posted_precision<>'unknown' and j.published_at>=now()-interval '7 days'))
 and (nullif(p_options->>'stage','') is null or exists(select 1 from ezjobs.companies c where c.id=j.company_id and c.stage=p_options->>'stage'))
 and not exists(select 1 from ezjobs.sources s where s.provider=j.source_provider and s.slug=j.source_board and not s.enabled)
 and exists(select 1 from ezjobs.job_offices jo join ezjobs.offices o on o.id=jo.office_id join ezjobs.cities c on c.id=o.city_id join ezjobs.countries co on co.code=c.country_code where jo.job_id=j.id and c.id=city and c.enabled and co.enabled and (west is null or case when west<=east then o.coordinates<@pg_catalog.box(pg_catalog.point(west,south),pg_catalog.point(east,north)) else o.coordinates<@pg_catalog.box(pg_catalog.point(west,south),pg_catalog.point(180,north)) or o.coordinates<@pg_catalog.box(pg_catalog.point(-180,south),pg_catalog.point(east,north)) end));
end $$;
create or replace function public.ezjobs_search(p_options jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare n integer:=coalesce((p_options->>'limit')::integer,40); before_score numeric:=(p_options->'cursor'->>'score')::numeric; after_id text:=coalesce(p_options->'cursor'->>'id',''); result jsonb;
begin
 if n<1 or n>100 or length(after_id)>180 then raise exception using errcode='22023',message='Invalid search page'; end if;
 with eligible as materialized (select * from ezjobs._eligible(p_options)), page as (select * from eligible where before_score is null or score<before_score or (score=before_score and id>after_id) order by score desc,id limit n+1), returned as (select * from page order by score desc,id limit n)
 select pg_catalog.jsonb_build_object('items',coalesce((select pg_catalog.jsonb_agg(ezjobs._job(r.id) order by r.score desc,r.id) from returned r),'[]'::jsonb),'total',(select count(*) from eligible),'next_cursor',case when (select count(*) from page)>n then (select pg_catalog.jsonb_build_object('score',score,'id',id) from returned order by score,id desc limit 1) else null end) into result;
 return result;
end $$;
create function public.ezjobs_map(p_options jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 with eligible as materialized(select * from ezjobs._eligible(p_options)), grouped as (
 select o.id as office_id,min(e.id) as representative,count(distinct e.id) as roles from eligible e join ezjobs.job_offices jo on jo.job_id=e.id join ezjobs.offices o on o.id=jo.office_id where o.city_id=coalesce(p_options->>'city','london') and (p_options->>'west' is null or case when (p_options->>'west')::float8<=(p_options->>'east')::float8 then o.coordinates<@pg_catalog.box(pg_catalog.point((p_options->>'west')::float8,(p_options->>'south')::float8),pg_catalog.point((p_options->>'east')::float8,(p_options->>'north')::float8)) else o.coordinates<@pg_catalog.box(pg_catalog.point((p_options->>'west')::float8,(p_options->>'south')::float8),pg_catalog.point(180,(p_options->>'north')::float8)) or o.coordinates<@pg_catalog.box(pg_catalog.point(-180,(p_options->>'south')::float8),pg_catalog.point((p_options->>'east')::float8,(p_options->>'north')::float8)) end) group by o.id), returned as (select * from grouped order by roles desc,office_id limit 500)
 select pg_catalog.jsonb_build_object('items',coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('job',ezjobs._job(r.representative),'role_count',r.roles,'office_id',r.office_id) order by r.roles desc,r.office_id) from returned r),'[]'::jsonb),'companies',(select count(*) from grouped),'roles',(select count(*) from eligible),'truncated',(select count(*) from grouped)>500) into result;
 return result;
end $$;
-- Add lightweight posting precision to detail and card responses without a second stored copy.
do $$declare definition text; begin
 select pg_catalog.pg_get_functiondef('ezjobs._job(text,boolean)'::regprocedure) into definition;
 execute replace(definition,'''published_at'',j.published_at','''published_at'',j.published_at,''posted_precision'',j.posted_precision');
end $$;
revoke all on function ezjobs._eligible(jsonb) from public,anon,authenticated;
revoke all on function public.ezjobs_map(jsonb) from public;
grant execute on function public.ezjobs_map(jsonb) to anon,authenticated,service_role;
