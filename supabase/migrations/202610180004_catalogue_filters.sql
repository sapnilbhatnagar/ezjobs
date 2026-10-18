create function ezjobs.search_catalogue(p_city text default 'london',p_query text default '',p_team text default null,p_workplace text default null,p_min_salary integer default null,p_sort text default 'recent',p_limit integer default 30,p_before_score numeric default null,p_after_id text default '',p_west double precision default null,p_south double precision default null,p_east double precision default null,p_north double precision default null,p_company text default null,p_stage text default null,p_senior_only boolean default false,p_posted_week boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb; begin
 if p_limit is null or p_limit<1 or p_limit>100 or length(p_query)>160 or p_sort not in ('recent','salary') or length(p_after_id)>180 then raise exception using errcode='22023',message='Invalid search options'; end if;
 if num_nonnulls(p_west,p_south,p_east,p_north) not in (0,4) or (p_west is not null and (p_west not between -180 and 180 or p_east not between -180 and 180 or p_south not between -85 and 85 or p_north not between -85 and 85 or p_south>p_north)) then raise exception using errcode='22023',message='Invalid map bounds'; end if;
 with eligible as (
  select j.*,case when p_sort='salary' then coalesce(j.salary_min,-1)::numeric else extract(epoch from j.published_at) end as score
  from ezjobs.jobs j where j.status='open' and not j.is_illustrative
   and (p_company is null or j.company_id=p_company)
   and (p_stage is null or exists(select 1 from ezjobs.companies cmp where cmp.id=j.company_id and cmp.stage=p_stage))
   and (not p_senior_only or j.seniority='Senior')
   and (not p_posted_week or j.published_at>=now()-interval '7 days')
   and (p_query='' or j.search_document @@ pg_catalog.websearch_to_tsquery('english'::regconfig,p_query))
   and (p_team is null or j.team=p_team) and (p_workplace is null or j.workplace=p_workplace)
   and (p_min_salary is null or j.salary_min>=p_min_salary)
   and exists(select 1 from ezjobs.job_offices jo join ezjobs.offices o on o.id=jo.office_id join ezjobs.cities c on c.id=o.city_id join ezjobs.countries co on co.code=c.country_code
    where jo.job_id=j.id and c.id=p_city and c.enabled and co.enabled and (p_west is null or (case when p_west<=p_east then o.coordinates <@ pg_catalog.box(pg_catalog.point(p_west,p_south),pg_catalog.point(p_east,p_north)) else o.coordinates <@ pg_catalog.box(pg_catalog.point(p_west,p_south),pg_catalog.point(180,p_north)) or o.coordinates <@ pg_catalog.box(pg_catalog.point(-180,p_south),pg_catalog.point(p_east,p_north)) end)))
 ), page as (
  select * from eligible where p_before_score is null or score<p_before_score or (score=p_before_score and id>p_after_id)
  order by score desc,id limit p_limit+1
 ), returned as (select * from page order by score desc,id limit p_limit), items as (
  select r.score,r.id,pg_catalog.jsonb_build_object('id',r.id,'title',r.title,'team',r.team,'department',r.department,'workplace',r.workplace,'seniority',r.seniority,'salary_min',r.salary_min,'salary_max',r.salary_max,'currency',r.currency,'published_at',r.published_at,'source_url',r.source_url,'fetched_at',r.fetched_at,'excerpt',left(r.description,480),
   'company',(select pg_catalog.jsonb_build_object('id',c.id,'name',c.name,'website',c.website,'industry',c.industry,'stage',c.stage,'size',c.size,'description',c.description,'brand_color',c.brand_color,'brand_ink',c.brand_ink,'mark',c.mark) from ezjobs.companies c where c.id=r.company_id),
   'offices',(select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',o.id,'city_id',o.city_id,'area',o.area,'lat',o.lat,'lng',o.lng,'location_precision',o.location_precision)), '[]'::jsonb) from ezjobs.job_offices jo join ezjobs.offices o on o.id=jo.office_id where jo.job_id=r.id)) as item from returned r
 ) select pg_catalog.jsonb_build_object('items',coalesce((select pg_catalog.jsonb_agg(item order by score desc,id) from items),'[]'::jsonb),'total',(select count(*) from eligible),'next_cursor',case when (select count(*) from page)>p_limit then (select pg_catalog.jsonb_build_object('score',score,'id',id) from returned order by score,id desc limit 1) else null end) into result;
 return result;
end $$;

create or replace function public.ezjobs_search(p_options jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
begin
 if pg_catalog.jsonb_typeof(p_options)<>'object' or pg_catalog.octet_length(p_options::text)>2500 then raise exception using errcode='22023',message='Invalid search options'; end if;
 return ezjobs.search_catalogue(coalesce(p_options->>'city','london'),coalesce(p_options->>'query',''),nullif(p_options->>'team',''),nullif(p_options->>'workplace',''),(p_options->>'min_salary')::integer,coalesce(p_options->>'sort','recent'),coalesce((p_options->>'limit')::integer,40),(p_options->'cursor'->>'score')::numeric,coalesce(p_options->'cursor'->>'id',''),(p_options->>'west')::float8,(p_options->>'south')::float8,(p_options->>'east')::float8,(p_options->>'north')::float8,nullif(p_options->>'company',''),nullif(p_options->>'stage',''),coalesce((p_options->>'senior_only')::boolean,false),coalesce((p_options->>'posted_week')::boolean,false));
end $$;

revoke all on function ezjobs.search_catalogue(text,text,text,text,integer,text,integer,numeric,text,double precision,double precision,double precision,double precision,text,text,boolean,boolean) from public;
grant execute on function ezjobs.search_catalogue(text,text,text,text,integer,text,integer,numeric,text,double precision,double precision,double precision,double precision,text,text,boolean,boolean) to anon,authenticated,service_role;
