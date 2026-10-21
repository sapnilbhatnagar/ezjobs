-- Each map place is represented by its newest role (21 October 2026), so a company card can say
-- how recently it posted without loading every role. The score is the posting time under the
-- default "recent" order.
create or replace function public.ezjobs_map(p_options jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 with eligible as materialized(select * from ezjobs._eligible(p_options)), grouped as (
 select o.id as office_id,(pg_catalog.array_agg(e.id order by e.score desc,e.id))[1] as representative,count(distinct e.id) as roles,max(e.score) as newest from eligible e join ezjobs.job_offices jo on jo.job_id=e.id join ezjobs.offices o on o.id=jo.office_id where o.city_id=coalesce(p_options->>'city','london') and (p_options->>'west' is null or case when (p_options->>'west')::float8<=(p_options->>'east')::float8 then o.coordinates<@pg_catalog.box(pg_catalog.point((p_options->>'west')::float8,(p_options->>'south')::float8),pg_catalog.point((p_options->>'east')::float8,(p_options->>'north')::float8)) else o.coordinates<@pg_catalog.box(pg_catalog.point((p_options->>'west')::float8,(p_options->>'south')::float8),pg_catalog.point(180,(p_options->>'north')::float8)) or o.coordinates<@pg_catalog.box(pg_catalog.point(-180,(p_options->>'south')::float8),pg_catalog.point((p_options->>'east')::float8,(p_options->>'north')::float8)) end) and (not coalesce((p_options->>'located_only')::boolean,false) or o.location_precision<>'city') group by o.id), returned as (select * from grouped order by roles desc,office_id limit 500)
 select pg_catalog.jsonb_build_object('items',coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('job',ezjobs._job(r.representative),'role_count',r.roles,'office_id',r.office_id) order by r.roles desc,r.office_id) from returned r),'[]'::jsonb),'companies',(select count(*) from grouped),'roles',(select count(*) from eligible),'truncated',(select count(*) from grouped)>500) into result;
 return result;
end $$;
