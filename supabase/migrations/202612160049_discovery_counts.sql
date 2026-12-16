-- A UK licence filter must also constrain the matching office, even in global search.
CREATE OR REPLACE FUNCTION ezjobs._eligible(p_options jsonb)
 RETURNS TABLE(id text, score numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare city text:=coalesce(p_options->>'city','london'); query text:=coalesce(p_options->>'query',''); sort text:=coalesce(p_options->>'sort','recent'); west float8:=(p_options->>'west')::float8; south float8:=(p_options->>'south')::float8; east float8:=(p_options->>'east')::float8; north float8:=(p_options->>'north')::float8;
 roles text[]:='{}'; want_sector text:=nullif(p_options->>'sector',''); intent boolean; tsq tsquery; posted_days integer; since timestamptz;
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
 -- New since your last visit (founder decision P2, 7 December 2026): dated roles posted after a
 -- moment in the last 21 days, which the browser sends rounded down to the hour.
 if coalesce(p_options->>'since','')<>'' then
  begin since:=(p_options->>'since')::timestamptz; exception when others then raise exception using errcode='22023',message='Invalid since'; end;
  if since<now()-interval '21 days' or since>now() then raise exception using errcode='22023',message='Invalid since'; end if;
 end if;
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
 and (since is null or (j.posted_precision<>'unknown' and j.published_at>=since))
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
 and (not coalesce((p_options->>'sponsor_only')::boolean,false) or exists(select 1 from ezjobs.company_sponsors cs where cs.company_id=j.company_id and cs.status='confirmed'))
 and not exists(select 1 from ezjobs.sources s where s.provider=j.source_provider and s.slug=j.source_board and not s.enabled)
 and exists(select 1 from ezjobs.job_offices jo join ezjobs.offices o on o.id=jo.office_id join ezjobs.cities c on c.id=o.city_id join ezjobs.countries co on co.code=c.country_code where jo.job_id=j.id and (not coalesce((p_options->>'located_only')::boolean,false) or o.location_precision<>'city') and (c.id=city or city='world' or (city ~ '^country:[A-Z]{2}$' and c.country_code=substr(city,9))) and (not coalesce((p_options->>'sponsor_only')::boolean,false) or c.country_code='GB') and c.enabled and co.enabled and (west is null or case when west<=east then o.coordinates<@pg_catalog.box(pg_catalog.point(west,south),pg_catalog.point(east,north)) else o.coordinates<@pg_catalog.box(pg_catalog.point(west,south),pg_catalog.point(180,north)) or o.coordinates<@pg_catalog.box(pg_catalog.point(-180,south),pg_catalog.point(east,north)) end));
end $function$;

CREATE OR REPLACE FUNCTION public.ezjobs_search(p_options jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare n integer:=coalesce((p_options->>'limit')::integer,40); before_score numeric:=(p_options->'cursor'->>'score')::numeric; after_id text:=coalesce(p_options->'cursor'->>'id',''); result jsonb;
 facets boolean:=coalesce((p_options->>'facets')::boolean,false) and before_score is null;
 days integer:=nullif(p_options->>'posted_days','')::integer;
begin
 if facets and days is not null and days not in (1,3,7,14,21) then raise exception using errcode='22023',message='Invalid posting window'; end if;
 if n<1 or n>100 or length(after_id)>180 then raise exception using errcode='22023',message='Invalid search page'; end if;
 -- Compute both sets of counts from the same candidates. Each ignores only its own selection.
 with candidates as materialized (
   select e.id,e.score,j.workplace,j.published_at,j.posted_precision,
    (nullif(p_options->>'workplace','') is null or j.workplace=p_options->>'workplace') as work_ok,
    (days is null or days=21 or (j.posted_precision<>'unknown' and j.published_at>=now()-make_interval(days=>days))) as date_ok
   from ezjobs._eligible(case when facets then p_options-'workplace'-'posted_days' else p_options end) e
   join ezjobs.jobs j on j.id=e.id
 ), eligible as materialized (select id,score from candidates where work_ok and date_ok), page as (select * from eligible where before_score is null or score<before_score or (score=before_score and id>after_id) order by score desc,id limit n+1), returned as (select * from page order by score desc,id limit n)
 select pg_catalog.jsonb_build_object('facets',case when facets then jsonb_build_object(
    'posted',(select jsonb_object_agg(d,qty) from (
      select d,(select count(*) from candidates where work_ok and
       (d=21 or (posted_precision<>'unknown' and published_at>=now()-make_interval(days=>d)))) qty
      from unnest(array[1,3,7,14,21]) d) t),
    'work',(select jsonb_object_agg(w,qty) from (
      select w,(select count(*) from candidates where date_ok and (w='' or workplace=w)) qty
      from unnest(array['','Remote','Hybrid','On-site']) w) t)
  ) end,
  'items',coalesce((select pg_catalog.jsonb_agg(ezjobs._job(r.id) order by r.score desc,r.id) from returned r),'[]'::jsonb),'total',(select count(*) from eligible),'companies',(select count(distinct j.company_id) from eligible e join ezjobs.jobs j on j.id=e.id),'today',(select count(*) from eligible e join ezjobs.jobs j on j.id=e.id where j.posted_precision<>'unknown' and j.published_at>=now()-interval '1 day'),'next_cursor',case when (select count(*) from page)>n then (select pg_catalog.jsonb_build_object('score',score,'id',id) from returned order by score,id desc limit 1) else null end,
  'company_summary',case when nullif(p_options->>'company','') is not null and before_score is null then ezjobs.company_summary(p_options->>'company',coalesce(p_options->>'city','london')) end) into result;
 return result;
end $function$;
