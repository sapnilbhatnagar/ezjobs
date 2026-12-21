-- Read the filtering columns with the match, while the job is already in hand.
-- The same statement snapshot governs office changes, freshness and 21/45 day boundaries.
set lock_timeout='2s';
CREATE OR REPLACE FUNCTION ezjobs._matches(p_options jsonb)
 RETURNS TABLE(id text, score numeric, company_id text, workplace text, published_at timestamptz, posted_precision text, first_seen_at timestamptz)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER ROWS 25000
 SET search_path TO ''
 SET random_page_cost TO '4'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
declare city text:=coalesce(p_options->>'city','london'); query text:=coalesce(p_options->>'query',''); sort text:=coalesce(p_options->>'sort','recent'); west float8:=(p_options->>'west')::float8; south float8:=(p_options->>'south')::float8; east float8:=(p_options->>'east')::float8; north float8:=(p_options->>'north')::float8;
 roles text[]:='{}'; want_sector text:=nullif(p_options->>'sector',''); intent boolean; tsq tsquery; words tsquery; phrases text[]:='{}'; excluded text[]:='{}'; posted_days integer; since timestamptz;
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
  if p_options->>'posted_days' not in ('hour','1','3','7','14','21','30','45') then raise exception using errcode='22023',message='Invalid posting window'; end if;
  posted_days:=case when p_options->>'posted_days'='hour' then 0 else (p_options->>'posted_days')::integer end;
 elsif coalesce((p_options->>'posted_week')::boolean,false) then posted_days:=7;
 end if;

 -- New since your last visit (founder decision P2, 7 December 2026): dated roles posted after a
 -- moment in the last 21 days, which the browser sends rounded down to the hour.
 if coalesce(p_options->>'since','')<>'' then
  begin since:=(p_options->>'since')::timestamptz; exception when others then raise exception using errcode='22023',message='Invalid since'; end;
  if since<now()-interval '21 days' or since>now() then raise exception using errcode='22023',message='Invalid since'; end if;
 end if;
 intent := cardinality(roles)>0 or want_sector is not null;
 if query<>'' then tsq := pg_catalog.websearch_to_tsquery('english'::regconfig,query);
  select p.words,p.phrases,p.excluded into words,phrases,excluded from ezjobs.search_plan(query) p;
 end if;
 return query select j.id,
  case when sort='salary' then coalesce(j.salary_min,-1)::numeric
   else extract(epoch from j.published_at)::numeric
    + case when query<>'' and pg_catalog.to_tsvector('english'::regconfig, j.title) @@ tsq then 10000000000 else 0 end
  end, j.company_id,j.workplace,j.published_at,j.posted_precision,j.first_seen_at
 from ezjobs.jobs j
 -- One row per job even when several offices match. An explicit join
 -- can batch to disk if the links outgrow the hash budget, whereas an
 -- uncorrelated IN under OR can fall back to scanning all links per job.
 left join (
   select distinct jo.job_id
   from ezjobs.job_offices jo
   join ezjobs.offices o on o.id=jo.office_id
   join ezjobs.cities c on c.id=o.city_id
   join ezjobs.countries co on co.code=c.country_code
   where c.enabled and co.enabled
     and (not coalesce((p_options->>'located_only')::boolean,false) or o.location_precision<>'city')
     and (c.id=city or city='world' or (city ~ '^country:[A-Z]{2}$' and c.country_code=substr(city,9)))
     and (not coalesce((p_options->>'sponsor_only')::boolean,false) or c.country_code='GB')
     and (west is null or case when west<=east
       then o.coordinates<@pg_catalog.box(pg_catalog.point(west,south),pg_catalog.point(east,north))
       else o.coordinates<@pg_catalog.box(pg_catalog.point(west,south),pg_catalog.point(180,north))
         or o.coordinates<@pg_catalog.box(pg_catalog.point(-180,south),pg_catalog.point(east,north)) end)
 ) linked on linked.job_id=j.id
 where j.status='open' and not j.is_illustrative and j.professional_role and not j.repeated_listing and j.fetched_at>=now()-interval '3 days'
 and (every_age or j.published_at between now()-interval '21 days' and now() or (posted_days>21 and (j.published_at between now()-interval '45 days' and now()
   and j.posted_precision='exact' and j.fetched_at>=now()-interval '36 hours'
   and j.source_url like 'https://%' and octet_length(j.description)>=200
   and (j.source_provider,j.source_board) in (select * from ezjobs.confirmed_boards()))))
 and (since is null or (j.posted_precision<>'unknown' and j.published_at>=since))
 and (posted_days is null or (not every_age and posted_days=45) or ezjobs.posting_bucket(j.published_at,j.posted_precision)<=posted_days)
 and (nullif(p_options->>'company','') is null or j.company_id=p_options->>'company')
 and (cardinality(roles)=0 or exists(select 1 from pg_catalog.unnest(roles) r where j.title ~* ('\m' || r)))
 and (want_sector is null or exists(select 1 from ezjobs.company_sectors cs where cs.company_id=j.company_id and cs.sector=want_sector))
 -- Keep the full-text lookup independent of the location join. Otherwise
 -- the planner may decompress every old posting in the selected country.
 and (query='' or intent or case
   -- The company sheet may request older roles. Restrict that scan to
   -- the company, retaining phrase positions and the original vector.
   when every_age and not j.keywords
   then pg_catalog.to_tsvector('english'::regconfig,j.search_text||' '||j.description) @@ tsq
   when not every_age and j.published_at<now()-interval '21 days'
   then pg_catalog.to_tsvector('english'::regconfig,j.search_text||' '||j.team) @@ tsq
   else j.id in (
     select k.id from ezjobs.jobs k
     where k.keywords and ezjobs.search_words(k.search_text,k.description) @@ words
       and cardinality(phrases)+cardinality(excluded)=0
     union all
     select r.id from (
       select k.id,k.search_text,k.description,row_number() over(order by k.published_at desc,k.id) as position
       from ezjobs.jobs k where k.keywords and ezjobs.search_words(k.search_text,k.description) @@ words
         and cardinality(phrases)+cardinality(excluded)>0
     ) r where ezjobs.has_phrases(case when r.position<=1200 then r.search_text||' '||r.description else r.search_text end,phrases,excluded)
   )
 end) and (query='' or not intent or pg_catalog.to_tsvector('english'::regconfig, j.search_text || ' ' || j.team) @@ tsq)
 and (nullif(p_options->>'team','') is null or j.team=p_options->>'team')
 and (nullif(p_options->>'workplace','') is null or j.workplace=p_options->>'workplace')
 and (nullif(p_options->>'min_salary','') is null or j.salary_min>=(p_options->>'min_salary')::integer)
 and (not coalesce((p_options->>'senior_only')::boolean,false) or j.seniority='Senior')
 and (nullif(p_options->>'stage','') is null or exists(select 1 from ezjobs.companies c where c.id=j.company_id and c.stage=p_options->>'stage'))
 and (not coalesce((p_options->>'sponsor_only')::boolean,false) or exists(select 1 from ezjobs.company_sponsors cs where cs.company_id=j.company_id and cs.status='confirmed'))
 and not exists(select 1 from ezjobs.sources s where s.provider=j.source_provider and s.slug=j.source_board and not s.enabled)
 and (
   (j.listing_country is not null and west is null
    and (city='world' or (city like 'country:%' and city='country:'||j.listing_country))
    and not coalesce((p_options->>'located_only')::boolean,false)
    and (not coalesce((p_options->>'sponsor_only')::boolean,false) or j.listing_country='GB')
    and j.listing_country in (select code from ezjobs.countries where enabled))
   or (linked.job_id is not null
       and (not coalesce((p_options->>'located_only')::boolean,false) or j.location_scope='city'))
 );
end $function$;

revoke all on function ezjobs._matches(jsonb) from public, anon, authenticated;

create or replace function ezjobs._eligible(p_options jsonb)
returns table(id text,score numeric) language sql stable security definer rows 25000 set search_path='' as $$
 select m.id,m.score from ezjobs._matches(p_options) m
$$;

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
 -- Keep one narrow set for the page and statistics. Only hydrate the returned page.
 with candidates as materialized (
   select m.id,m.score,m.company_id,m.workplace,m.published_at,m.posted_precision,
     (nullif(p_options->>'workplace','') is null or m.workplace=p_options->>'workplace') work_ok,
     ezjobs.posting_bucket(m.published_at,m.posted_precision) bucket
   from ezjobs._matches(case when facets then p_options-'workplace' else p_options end) m
 ), eligible as not materialized (
   select * from candidates where work_ok and (history or bucket<=days)
 ), page as (
   select id,score from eligible where before_score is null or score<before_score or (score=before_score and id>after_id)
   order by score desc,id limit n+1
 ), returned as (select * from page order by score desc,id limit n),
 totals as (
   select count(*) roles,count(distinct company_id) firms,
     count(*) filter(where posted_precision<>'unknown' and published_at>=now()-interval '1 day') today
   from eligible
 ), counts as materialized (
   select bucket,workplace,work_ok,count(*) qty from candidates
   where facets group by 1,2,3
 )
 select pg_catalog.jsonb_build_object('facets',case when facets then jsonb_build_object(

    'hours',coalesce((select jsonb_object_agg(hour_number,qty) from (
      select floor(extract(epoch from published_at)/3600)::bigint hour_number,count(*) qty
      from eligible where posted_precision<>'unknown' and published_at>=now()-interval '21 days'
      group by 1
    ) h),'{}'::jsonb),
    'posted',(select jsonb_object_agg(case when d=0 then 'hour' else d::text end,qty) from (
      select d,(select coalesce(sum(qty),0) from counts where work_ok and
       bucket<=d) qty
      from unnest(array[0,1,3,7,14,21,30,45]) d) t),
    'work',(select jsonb_object_agg(w,qty) from (
      select w,(select coalesce(sum(qty),0) from counts where (history or bucket<=days) and (w='' or workplace=w)) qty
      from unnest(array['','Remote','Hybrid','On-site']) w) t)
  ) end,
  'items',coalesce((select pg_catalog.jsonb_agg(ezjobs._job(r.id) order by r.score desc,r.id) from returned r),'[]'::jsonb),'total',totals.roles,'companies',totals.firms,'today',totals.today,'next_cursor',case when (select count(*) from page)>n then (select pg_catalog.jsonb_build_object('score',score,'id',id) from returned order by score,id desc limit 1) else null end,
  'company_summary',case when nullif(p_options->>'company','') is not null and before_score is null then ezjobs.company_summary(p_options->>'company',coalesce(p_options->>'city','london')) end) into result from totals;
 return result;
end $function$;

CREATE OR REPLACE FUNCTION public.ezjobs_pulse(p_city text DEFAULT 'london'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '5s'
AS $function$
declare result jsonb; begin
 if p_city is null or length(p_city)>80 then raise exception using errcode='22023',message='Invalid city'; end if;
 with roles as materialized (
   select m.published_at,m.posted_precision,m.first_seen_at
   from ezjobs._matches(jsonb_build_object('city',p_city)) m
 )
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
end $function$;
