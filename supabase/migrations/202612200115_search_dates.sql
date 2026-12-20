-- Discovery may retain previously admitted jobs after the 21-day intake
-- window. Keep _eligible({}) and the Directory, health and pulse on fresh jobs.
set lock_timeout='2s';

-- Smallest interval that includes this role. Zero denotes one hour. Spotted
-- roles contribute only to the 21-day baseline and wider windows.
create function ezjobs.posting_bucket(posted timestamptz, precision_key text)
returns integer language sql stable as $$
 select case
  when posted>now() or posted<now()-interval '45 days' then null
  when precision_key='unknown' then case when posted>=now()-interval '21 days' then 21 end
  when precision_key='exact' and posted>=now()-interval '1 hour' then 0
  when posted>=now()-interval '1 day' then 1
  when posted>=now()-interval '3 days' then 3
  when posted>=now()-interval '7 days' then 7
  when posted>=now()-interval '14 days' then 14
  when posted>=now()-interval '21 days' then 21
  when posted>=now()-interval '30 days' then 30
  else 45 end
$$;
revoke all on function ezjobs.posting_bucket(timestamptz,text) from public,anon,authenticated,service_role;

-- Use a hashed set of healthy boards. Older rows record their first check
-- each UTC day, while the source records every successful full/conditional
-- check. Do not extend pending-empty or failing boards, or invent dates.
create function ezjobs.confirmed_boards() returns table(provider text,slug text)
language sql stable set search_path='' as $$
 select s.provider::text,s.slug from ezjobs.sources s
 where s.enabled and s.last_ok_at>=now()-interval '24 hours'
 and s.empty_observations=0 and s.fail_streak=0
$$;
revoke all on function ezjobs.confirmed_boards() from public,anon,authenticated,service_role;

do $$
declare
 body text;
 -- Inline the same condition in each query to avoid per-row function calls
 -- and keep PostgreSQL from detoasting descriptions for fresh roles.
 extended text:=$x$(j.published_at between now()-interval '45 days' and now()
   and j.posted_precision='exact' and j.fetched_at>=now()-interval '36 hours'
   and j.source_url like 'https://%' and octet_length(j.description)>=200
   and (j.source_provider,j.source_board) in (select * from ezjobs.confirmed_boards()))$x$;
 fresh text:='j.published_at between now()-interval ''21 days'' and now()';
 target regprocedure;
begin
 body:=pg_get_functiondef('ezjobs._eligible(jsonb)'::regprocedure);
 if strpos(body,'if posted_days=21')=0 or strpos(body,'(every_age or j.published_at>=now()-interval ''21 days'')')=0
    or strpos(body,'else j.id in (')=0 then raise exception 'Unexpected search eligibility'; end if;
 body:=replace(body,'(''1'',''3'',''7'',''14'',''21'')','(''hour'',''1'',''3'',''7'',''14'',''21'',''30'',''45'')');
 body:=replace(body,'posted_days:=(p_options->>''posted_days'')::integer;',
   'posted_days:=case when p_options->>''posted_days''=''hour'' then 0 else (p_options->>''posted_days'')::integer end;');
 body:=replace(body,'if posted_days=21 then posted_days:=null; end if;','');
 body:=replace(body,'(every_age or j.published_at>=now()-interval ''21 days'')',
   '(every_age or '||fresh||' or (posted_days>21 and '||extended||'))');
 body:=replace(body,$a$(posted_days is null or (j.posted_precision<>'unknown' and j.published_at>=now()-pg_catalog.make_interval(days=>posted_days)))$a$,
   '(posted_days is null or ezjobs.posting_bucket(j.published_at,j.posted_precision)<=posted_days)');
 -- Preserve the recent GIN lookup. For retained jobs search the short
 -- employer/title/location/team text, avoiding thousands of archived bodies.
 body:=replace(body,'else j.id in (',$a$when j.published_at<now()-interval '21 days'
   then pg_catalog.to_tsvector('english'::regconfig,j.search_text||' '||j.team) @@ tsq
   else j.id in ($a$);
 if strpos(body,'ezjobs.posting_bucket')=0 or strpos(body,'''30'',''45''')=0 then raise exception 'Unknown window'; end if;
 execute body;

 body:=pg_get_functiondef('public.ezjobs_job_page(text)'::regprocedure);
 if strpos(body,fresh)=0 then raise exception 'Unknown detail'; end if;
 execute replace(body,fresh,'('||fresh||' or (j.id=p_id and '||extended||'))');

 foreach target in array array['ezjobs.regional_markets()'::regprocedure,'public.ezjobs_geographies()'::regprocedure,
                               'public.ezjobs_atlas()'::regprocedure] loop
   body:=pg_get_functiondef(target);
   body:=replace(body,'j.published_at>=now()-interval ''21 days''',fresh);
   if strpos(body,fresh)=0 then raise exception 'Unexpected market query %',target; end if;
   body:=replace(body,fresh,'('||fresh||' or '||extended||')');
   if target='public.ezjobs_atlas()'::regprocedure then
    -- One additional small integer per aggregate. Keep positions 0..5
    -- unchanged for existing browsers. No role IDs or descriptions sent.
    body:=replace(body,'j.id,j.company_id,j.team,','ezjobs.posting_bucket(j.published_at,j.posted_precision) as bucket,j.id,j.company_id,j.team,');
    body:=replace(body,'a.id,a.company_id,a.team,','a.bucket,a.id,a.company_id,a.team,');
    body:=replace(body,'id,company_id,team,workplace,broad','id,company_id,team,workplace,broad,bucket');
    body:=replace(body,'company_id,team,workplace,broad,places,count(*)','company_id,team,workplace,broad,places,bucket,count(*)');
    body:=replace(body,'group by company_id,team,workplace,broad,places','group by company_id,team,workplace,broad,places,bucket');
    body:=replace(body,'broad,places,n)','broad,places,n,bucket)');
    if strpos(body,'n,bucket)')=0 then raise exception 'Unknown atlas'; end if;
   end if;
   execute body;
 end loop;
 -- Include both windows in the existing per-board equality comparison.
 body:=pg_get_functiondef('ezjobs.group_listings(text,text)'::regprocedure);
 if strpos(body,'j.published_at>=now()-interval ''21 days''')=0 then raise exception 'Unknown grouping'; end if;
 execute replace(body,'j.published_at>=now()-interval ''21 days''',
   '('||fresh||' or (j.published_at>=now()-interval ''45 days'' and j.posted_precision=''exact'' and j.source_url like ''https://%''))');
end $$;

-- Mark cross-window duplicates before the expanded results become visible.
do $$
declare b record;
begin
 for b in select distinct source_provider,source_board from (
   select source_provider,source_board from ezjobs.jobs
   where status='open' and not is_illustrative and professional_role
     and published_at between now()-interval '45 days' and now()
     and fetched_at>=now()-interval '3 days' and location_label<>'' and octet_length(description)>=200
   group by source_provider,source_board,lower(btrim(title)),location_label
   having count(*)>1 and min(published_at)<now()-interval '21 days'
 ) boards loop
   perform ezjobs.group_listings(b.source_provider,b.source_board);
 end loop;
end $$;

CREATE OR REPLACE FUNCTION public.ezjobs_search(p_options jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare n integer:=coalesce((p_options->>'limit')::integer,40); before_score numeric:=(p_options->'cursor'->>'score')::numeric; after_id text:=coalesce(p_options->'cursor'->>'id',''); result jsonb;
 facets boolean:=coalesce((p_options->>'facets')::boolean,false) and before_score is null;
 window_key text:=coalesce(nullif(p_options->>'posted_days',''),
   case when coalesce((p_options->>'posted_week')::boolean,false) then '7' else '45' end);
 days integer;
 history boolean:=coalesce((p_options->>'include_older')::boolean,false)
    and nullif(p_options->>'company','') is not null and not (p_options ? 'posted_days' or p_options ? 'posted_week');
begin
 if window_key not in ('hour','1','3','7','14','21','30','45') then raise exception using errcode='22023',message='Invalid posting window'; end if;
 days:=case when window_key='hour' then 0 else window_key::integer end;
 if not history then
   p_options:=jsonb_set(p_options,'{posted_days}',to_jsonb(case when facets then '45' else window_key end));
 end if;
 if n<1 or n>100 or length(after_id)>180 then raise exception using errcode='22023',message='Invalid search page'; end if;
 -- Compute both sets of counts from the same candidates. Each ignores only its own selection.
 with candidates as materialized (
   select e.id,e.score,j.company_id,j.workplace,j.published_at,j.posted_precision,
    (nullif(p_options->>'workplace','') is null or j.workplace=p_options->>'workplace') as work_ok,
    ezjobs.posting_bucket(j.published_at,j.posted_precision) as bucket,
    (history or ezjobs.posting_bucket(j.published_at,j.posted_precision)<=days) as date_ok
   from ezjobs._eligible(case when facets then p_options-'workplace' else p_options end) e
   join ezjobs.jobs j on j.id=e.id
 ), eligible as materialized (select id,score,company_id,published_at,posted_precision from candidates where work_ok and date_ok), page as (select * from eligible where before_score is null or score<before_score or (score=before_score and id>after_id) order by score desc,id limit n+1), returned as (select * from page order by score desc,id limit n)
 select pg_catalog.jsonb_build_object('facets',case when facets then jsonb_build_object(

    'hours',coalesce((select jsonb_object_agg(hour_number,qty) from (
      select floor(extract(epoch from published_at)/3600)::bigint hour_number,count(*) qty
      from eligible where posted_precision<>'unknown' and published_at>=now()-interval '21 days'
      group by 1
    ) h),'{}'::jsonb),
    'posted',(select jsonb_object_agg(case when d=0 then 'hour' else d::text end,qty) from (
      select d,(select count(*) from candidates where work_ok and
       bucket<=d) qty
      from unnest(array[0,1,3,7,14,21,30,45]) d) t),
    'work',(select jsonb_object_agg(w,qty) from (
      select w,(select count(*) from candidates where date_ok and (w='' or workplace=w)) qty
      from unnest(array['','Remote','Hybrid','On-site']) w) t)
  ) end,
  'items',coalesce((select pg_catalog.jsonb_agg(ezjobs._job(r.id) order by r.score desc,r.id) from returned r),'[]'::jsonb),'total',(select count(*) from eligible),'companies',(select count(distinct company_id) from eligible),'today',(select count(*) from eligible where posted_precision<>'unknown' and published_at>=now()-interval '1 day'),'next_cursor',case when (select count(*) from page)>n then (select pg_catalog.jsonb_build_object('score',score,'id',id) from returned order by score,id desc limit 1) else null end,
  'company_summary',case when nullif(p_options->>'company','') is not null and before_score is null then ezjobs.company_summary(p_options->>'company',coalesce(p_options->>'city','london')) end) into result;
 return result;
end $function$;
