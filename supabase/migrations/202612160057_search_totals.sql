-- Reuse eligible metadata for both counts, avoiding two more joins on the jobs table.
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
   select e.id,e.score,j.company_id,j.workplace,j.published_at,j.posted_precision,
    (nullif(p_options->>'workplace','') is null or j.workplace=p_options->>'workplace') as work_ok,
    (days is null or days=21 or (j.posted_precision<>'unknown' and j.published_at>=now()-make_interval(days=>days))) as date_ok
   from ezjobs._eligible(case when facets then p_options-'workplace'-'posted_days' else p_options end) e
   join ezjobs.jobs j on j.id=e.id
 ), eligible as materialized (select id,score,company_id,published_at,posted_precision from candidates where work_ok and date_ok), page as (select * from eligible where before_score is null or score<before_score or (score=before_score and id>after_id) order by score desc,id limit n+1), returned as (select * from page order by score desc,id limit n)
 select pg_catalog.jsonb_build_object('facets',case when facets then jsonb_build_object(
    'posted',(select jsonb_object_agg(d,qty) from (
      select d,(select count(*) from candidates where work_ok and
       (d=21 or (posted_precision<>'unknown' and published_at>=now()-make_interval(days=>d)))) qty
      from unnest(array[1,3,7,14,21]) d) t),
    'work',(select jsonb_object_agg(w,qty) from (
      select w,(select count(*) from candidates where date_ok and (w='' or workplace=w)) qty
      from unnest(array['','Remote','Hybrid','On-site']) w) t)
  ) end,
  'items',coalesce((select pg_catalog.jsonb_agg(ezjobs._job(r.id) order by r.score desc,r.id) from returned r),'[]'::jsonb),'total',(select count(*) from eligible),'companies',(select count(distinct company_id) from eligible),'today',(select count(*) from eligible where posted_precision<>'unknown' and published_at>=now()-interval '1 day'),'next_cursor',case when (select count(*) from page)>n then (select pg_catalog.jsonb_build_object('score',score,'id',id) from returned order by score,id desc limit 1) else null end,
  'company_summary',case when nullif(p_options->>'company','') is not null and before_score is null then ezjobs.company_summary(p_options->>'company',coalesce(p_options->>'city','london')) end) into result;
 return result;
end $function$;
