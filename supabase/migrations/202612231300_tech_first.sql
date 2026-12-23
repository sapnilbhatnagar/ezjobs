-- The Job List and the map open on technology employers and on technology work at any other employer. Reading every title
-- takes ten seconds, so the fast list keeps each answer when a role is added or renamed. shared/techTitles.ts holds the
-- same patterns with "\b" for "\y". server/techEmployer.ts judged the first employers,
-- and scripts/backend/publish-boards.ts adds new ones.
begin;
set local lock_timeout='2s';
create table ezjobs.tech_companies(company_id text primary key references ezjobs.companies on delete cascade);
alter table ezjobs.tech_companies enable row level security;
revoke all on ezjobs.tech_companies from public,anon,authenticated,service_role;
-- Empty until the role's next feed refresh, so nothing is rewritten in bulk.
alter table ezjobs.browse_facts add column tech_title boolean;

create function ezjobs.tech_title(title text) returns boolean language sql immutable parallel safe set search_path='' as $re$
 select (title ~* '\y(?:software|programmer|programmierer(?:in)?|programadora?|programmeur|softwareentwick\w*|webentwick\w*|anwendungsentwick\w*|systementwick\w*|fachinformatiker(?:in)?|wirtschaftsinformatik\w*|informatiker(?:in)?|informaticien(?:ne)?|informatique|inform[aá]tic[oa]|entwickler(?:in)?|d[ée]veloppeu(?:r|se)|desarrollador(?:a)?|sviluppatore|ontwikkelaar|(?:system)?utvecklare|utvikler|udvikler|developers?|dev ?ops|devsecops|ml ?ops|sre|site reliability|front[ -]?end|back[ -]?end|full[ -]?stack|android|ios|sdet|webmaster|(?:java|javascript|typescript|python|php|ruby|rust|golang|scala|kotlin|swift|react|angular|node(?:\.?js)?|sql|abap|cobol|mainframe|kubernetes|linux|unix|azure|aws|gcp|mulesoft|platform|infrastructure|network|systems? integration|application|applications|api|web|mobile|cloud|build and release|observability|storage|semiconductors?|ml|iot|identity|iam|voip|unified communications|gtm|prompt|forward deployed|perception|autonomy|flight software|embedded|firmware|asic|fpga|vlsi|rtl|silicon|analog|mixed[ -]signal|rf|radio frequency|pcb|hardware|electronics?|robotics?|mechatronics?) (?:engineer\w*|ing[eé]nieur\w*|develop\w*|architects?|analysts?|consultants?|specialists?|administrators?|admin|managers?|leads?|director|head|officer|technicians?|scientists?|research\w*|intern\w*|associate|expert)|machine learning|deep learning|computer vision|natural language processing|artificial intelligence|ai|gen ?ai|genai|llms?|applied scientists?|members? of technical staff|data (?:& ai|and ai|analy\w*|architect\w*|engineer\w*|scientists?|science|platforms?|governance|stewards?|warehous\w*|model\w*|quality|products?|visuali[sz]ation|migration|management|strategy|operations|integration|infrastructure|protection engineer\w*)|analista de datos|ing[eé]nieur\w* data|business intelligence|(?:bi|analytics|power ?bi|tableau|database|etl) (?:engineer\w*|ing[eé]nieur\w*|develop\w*|architects?|analysts?|consultants?|specialists?|administrators?|admin|managers?|leads?|director|head|officer|technicians?|scientists?|research\w*|intern\w*|associate|expert)|power bi|dba|gis|cyber\w*|(?:information|it|network|cloud|application|product|infrastructure|data|offensive) security|infosec|penetration test\w*|pen ?tester|soc analysts?|security (?:engineer\w*|architects?|researchers?)|(?:solutions?|enterprise|technical|integration|domain|digital|systems?|information) architects?|(?:systems?|network|database|server) administrat\w*|sys ?admin|systemadministrator(?:in)?|information technology|information systems?|help ?desk|service ?desk|desktop support|(?:technical|application|applications|software|level [123]|tier [123]|l[123]) support|technical (?:program|programme|project|product|delivery|account) managers?|(?:cto|ciso|cio)|chief (?:technology|information|data|ai|digital|product) officer|tech lead\w*|tech support|netzwerk\w*|(?:head|director|vp|vice president),? (?:of )?technology|technolog(?:y|ies) (?:risk|audit|director|analysts?|consultants?|transformation)|digital (?:transformation|product\w*|technolog\w*|platforms?|solutions?)|scrum masters?|agile (?:coach|delivery|project|lead|master)\w*|product owners?|(?:technical|software|platform|saas|mobile|api|web|app|apps|ecommerce|e-commerce|payments) product (?:managers?|management|lead|director)|product designers?|ux|ui|user (?:experience|interface|research\w*)|interaction design\w*|web design\w*|salesforce|servicenow|sap|abap|netsuite|workday (?:hris|hcm|integrations?|engineer\w*|ing[eé]nieur\w*|develop\w*|architects?|analysts?|consultants?|specialists?|administrators?|admin|managers?|leads?|director|head|officer|technicians?|scientists?|research\w*|intern\w*|associate|expert)|sharepoint|dynamics (?:365|crm|ax|nav)|d365|cloud|erp|crm (?:engineer\w*|ing[eé]nieur\w*|develop\w*|architects?|analysts?|consultants?|specialists?|administrators?|admin|managers?|leads?|director|head|officer|technicians?|scientists?|research\w*|intern\w*|associate|expert)|blockchain|web3|crypto(?:currenc\w*|graph\w*)?|defi|solidity|smart contracts?|robotics?|firmware|embedded (?:software|systems?|linux|c|developer\w*|engineer\w*)|fpga|asic|vlsi|quantum (?:comput\w*|software|algorithm\w*|hardware|engineer\w*|research\w*|scientists?|physic\w*|error)|autonomous (?:vehicles?|systems?|driving)|game (?:designers?|producers?|artists?|director|programm\w*|testers?)|gameplay|level designers?|technical artists?|technical writers?|documentation engineers?|qa (?:engineer\w*|analysts?|automation|testers?|leads?|managers?|specialists?)|software test\w*|test automation|automation testers?|testautomat\w*)\y|\.net\y|\yc#|\yc\+\+'
  and title !~* '\y(?:(?:business|land|property|real estate|housing|curriculum|instructional|learning|training|talent|people|franchise|market|sales|territory|partnerships?|leadership|recipe|formulation|menu|content|course|workforce|fund|community|child|youth|early childhood|project|program|programme|supplier|vendor|economic|retail|store|restaurant|hotel|wind|solar|renewables?|energy) developers?|(?:hvac|refrigeration|mechanical|electrical|civil|structural|plumbing|fire(?: protection| alarm| sprinkler)?|lighting|landscape|irrigation|naval|interior|heritage|roof(?:ing)?|facade|bridge|highway|traffic|water|wastewater|sewer|geotechnical|rail(?:way)?|track|social|green|blue|transport\w*|energy|civic|hospital|school|campus|physical|critical|power|utility|utilities|gas|pipeline|road) (?:& |and )?(?:infrastructure|network|systems?|applications?|platform) (?:engineer\w*|ing[eé]nieur\w*|develop\w*|architects?|analysts?|consultants?|specialists?|administrators?|admin|managers?|leads?|director|head|officer|technicians?|scientists?|research\w*|intern\w*|associate|expert))\y')
  or title ~ '(?<![A-Za-z]|(?:DE|AT|CH|FR|ES|PT|NL|BE|UK|EN|PL)/)IT(?![A-Za-z]|/(?:DE|AT|CH|FR|ES|PT|NL|BE|UK|EN|PL)(?![A-Za-z]))'
$re$;
revoke all on function ezjobs.tech_title(text) from public,anon,authenticated;

CREATE OR REPLACE FUNCTION ezjobs.maintain_browse_job()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if tg_op='DELETE' or (tg_op='UPDATE' and old.id<>new.id) then
   delete from ezjobs.browse_facts where id=old.id;
   if tg_op='DELETE' then return null; end if;
 end if;
 if new.status<>'open' or new.is_illustrative or not new.professional_role or new.repeated_listing
    or new.published_at<now()-interval '45 days' then
   if tg_op='UPDATE' then delete from ezjobs.browse_facts where id=new.id; end if;
   return null;
 end if;
 if tg_op='UPDATE' and old.id=new.id then
   update ezjobs.browse_facts set company_id=new.company_id,workplace=new.workplace,
     published_at=new.published_at,first_seen_at=new.first_seen_at,fetched_at=new.fetched_at,
     posted_precision=new.posted_precision,provider=new.source_provider,board=new.source_board,
     detailed=new.source_url like 'https://%' and octet_length(new.description)>=200,
     listing_country=new.listing_country,
     -- A feed sends every title again. Only one that is new here is read.
     tech_title=case when tech_title is null or new.title is distinct from old.title then ezjobs.tech_title(new.title) else tech_title end
   where id=new.id;
   if found then return null; end if;
 end if;
 insert into ezjobs.browse_facts
 values (new.id,new.company_id,new.workplace,new.published_at,new.first_seen_at,new.fetched_at,
   new.posted_precision,new.source_provider,new.source_board,
   new.source_url like 'https://%' and octet_length(new.description)>=200,new.listing_country,ezjobs.browse_cities(new.id),ezjobs.tech_title(new.title))
 on conflict(id) do update set company_id=excluded.company_id,workplace=excluded.workplace,
   published_at=excluded.published_at,first_seen_at=excluded.first_seen_at,fetched_at=excluded.fetched_at,
   posted_precision=excluded.posted_precision,provider=excluded.provider,board=excluded.board,
   detailed=excluded.detailed,listing_country=excluded.listing_country,cities=excluded.cities,tech_title=excluded.tech_title;
 return null;
end $function$;
CREATE OR REPLACE FUNCTION public.ezjobs_warm_browse(p_owner uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET lock_timeout TO '150ms'
AS $function$
declare cursor_id text; last_id text; n integer; bytes bigint;
begin
 if not exists(select from ezjobs.bulk_slot where owner=p_owner and expires>clock_timestamp()) then
   raise exception 'Bulk lease required';
 end if;
 bytes:=pg_database_size(current_database());
 if bytes>=435000000 then raise exception 'Browse reserve'; end if;
 insert into ezjobs.browse_progress default values on conflict do nothing;
 select through_id into cursor_id from ezjobs.browse_progress where not ready for update;
 if not found then return jsonb_build_object('ready',true,'bytes',bytes); end if;
 with page as materialized (
   select id,company_id,workplace,published_at,first_seen_at,fetched_at,posted_precision,
     source_provider,source_board,source_url like 'https://%' and octet_length(description)>=200 as detailed,
     listing_country,title,status='open' and not is_illustrative and professional_role and not repeated_listing
      and published_at>=now()-interval '45 days' as keep
   from ezjobs.jobs where id>cursor_id order by id limit 180 for share
 ), stored as (
   insert into ezjobs.browse_facts
   select id,company_id,workplace,published_at,first_seen_at,fetched_at,posted_precision,
     source_provider,source_board,detailed,listing_country,ezjobs.browse_cities(id),ezjobs.tech_title(title)
   from page where keep on conflict(id) do nothing
 )
 select max(id),count(*) into last_id,n from page;
 update ezjobs.browse_progress set through_id=coalesce(last_id,cursor_id),ready=n<180 where singleton;
 return jsonb_build_object('ready',n<180,'bytes',bytes,'scanned',n);
end $function$;

drop function ezjobs._matches(jsonb);
CREATE OR REPLACE FUNCTION ezjobs._matches(p_options jsonb)
 RETURNS TABLE(id text, score numeric, company_id text, workplace text, published_at timestamp with time zone, posted_precision text, first_seen_at timestamp with time zone, tech boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER ROWS 25000
 SET search_path TO ''
 SET random_page_cost TO '4'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
declare city text:=coalesce(p_options->>'city','london'); query text:=coalesce(p_options->>'query',''); sort text:=coalesce(p_options->>'sort','recent'); west float8:=(p_options->>'west')::float8; south float8:=(p_options->>'south')::float8; east float8:=(p_options->>'east')::float8; north float8:=(p_options->>'north')::float8;
 tech_only boolean:=coalesce((p_options->>'tech_only')::boolean,false);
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
 if p_options-array['city','query','sort','facets','posted_days','limit','cursor','tech_only']::text[]='{}'::jsonb
    and query='' and sort='recent' and exists(select from ezjobs.browse_progress where ready) then
   return query
   with scope as (
      select array_agg(c.id) cities from ezjobs.cities c join ezjobs.countries k on k.code=c.country_code
      where c.enabled and k.enabled and (city='world' or c.id=city or city='country:'||c.country_code)
   )
   select f.id,extract(epoch from f.published_at),f.company_id,f.workplace,f.published_at,
          f.posted_precision,f.first_seen_at,f.tech_title is true or tech.company_id is not null
   from ezjobs.browse_facts f cross join scope s
   left join ezjobs.tech_companies tech on tech.company_id=f.company_id
   where (not tech_only or f.tech_title or tech.company_id is not null)
     and f.fetched_at>=now()-interval '3 days' and f.published_at<=now()
     and (f.published_at>=now()-interval '21 days' or (
       posted_days>21 and f.published_at>=now()-interval '45 days'
       and f.posted_precision='exact' and f.fetched_at>=now()-interval '36 hours'
       and f.detailed and (f.provider,f.board) in (select * from ezjobs.confirmed_boards())))
     and (posted_days is null or posted_days=45 or ezjobs.posting_bucket(f.published_at,f.posted_precision)<=posted_days)
     and not coalesce((f.provider,f.board) in
       (select x.provider,x.slug from ezjobs.sources x where not x.enabled),false)
     and ((f.listing_country is not null and (city='world' or city='country:'||f.listing_country)
       and f.listing_country in (select code from ezjobs.countries where enabled))
       or f.cities && s.cities);
   return;
 end if;
 return query select j.id,
  case when sort='salary' then coalesce(j.salary_min,-1)::numeric
   else extract(epoch from j.published_at)::numeric
    + case when query<>'' and pg_catalog.to_tsvector('english'::regconfig, j.title) @@ tsq then 10000000000 else 0 end
  end, j.company_id,j.workplace,j.published_at,j.posted_precision,j.first_seen_at,titled.id is not null or tech.company_id is not null
 from ezjobs.jobs j
 left join ezjobs.tech_companies tech on tech.company_id=j.company_id
 left join ezjobs.browse_facts titled on titled.id=j.id and titled.tech_title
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
 and (not tech_only or titled.id is not null or tech.company_id is not null)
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
revoke all on function ezjobs._matches(jsonb) from public,anon,authenticated;

CREATE OR REPLACE FUNCTION public.ezjobs_search(p_options jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare tech_only boolean:=coalesce((p_options->>'tech_only')::boolean,false);
 n integer:=coalesce((p_options->>'limit')::integer,40); before_score numeric:=(p_options->'cursor'->>'score')::numeric; after_id text:=coalesce(p_options->'cursor'->>'id',''); result jsonb;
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
     (not tech_only or m.tech) tech_ok,m.tech,
     ezjobs.posting_bucket(m.published_at,m.posted_precision) bucket
   from ezjobs._matches(case when facets then p_options-'workplace'-'tech_only' else p_options end) m
 ), eligible as not materialized (
   select * from candidates where work_ok and tech_ok and (history or bucket<=days)
 ), page as (
   select id,score from eligible where before_score is null or score<before_score or (score=before_score and id>after_id)
   order by score desc,id limit n+1
 ), returned as (select * from page order by score desc,id limit n),
 totals as (
   select count(*) roles,count(distinct company_id) firms,
     count(*) filter(where posted_precision<>'unknown' and published_at>=now()-interval '1 day') today
   from eligible
 ), counts as materialized (
   select bucket,workplace,work_ok,tech_ok,tech,count(*) qty from candidates
   where facets group by 1,2,3,4,5
 )
 select pg_catalog.jsonb_build_object('facets',case when facets then jsonb_build_object(

    'hours',coalesce((select jsonb_object_agg(hour_number,qty) from (
      select floor(extract(epoch from published_at)/3600)::bigint hour_number,count(*) qty
      from eligible where posted_precision<>'unknown' and published_at>=now()-interval '21 days'
      group by 1
    ) h),'{}'::jsonb),
    'posted',(select jsonb_object_agg(case when d=0 then 'hour' else d::text end,qty) from (
      select d,(select coalesce(sum(qty),0) from counts where work_ok and tech_ok and
       bucket<=d) qty
      from unnest(array[0,1,3,7,14,21,30,45]) d) t),
    'work',(select jsonb_object_agg(w,qty) from (
      select w,(select coalesce(sum(qty),0) from counts where tech_ok and (history or bucket<=days) and (w='' or workplace=w)) qty
      from unnest(array['','Remote','Hybrid','On-site']) w) t),
    'industry',(select jsonb_build_object('tech',coalesce(sum(qty) filter(where tech),0),'all',coalesce(sum(qty),0))
      from counts where work_ok and (history or bucket<=days))
  ) end,
  'items',coalesce((select pg_catalog.jsonb_agg(ezjobs._job(r.id) order by r.score desc,r.id) from returned r),'[]'::jsonb),'total',totals.roles,'companies',totals.firms,'today',totals.today,'next_cursor',case when (select count(*) from page)>n then (select pg_catalog.jsonb_build_object('score',score,'id',id) from returned order by score,id desc limit 1) else null end,
  'company_summary',case when nullif(p_options->>'company','') is not null and before_score is null then ezjobs.company_summary(p_options->>'company',coalesce(p_options->>'city','london')) end) into result from totals;
 return result;
end $function$;
CREATE OR REPLACE FUNCTION public.ezjobs_atlas()
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '6s'
AS $function$
with active as materialized (
 select ezjobs.posting_bucket(j.published_at,j.posted_precision) as bucket,j.id,j.company_id,j.team,j.workplace,j.listing_country,j.location_scope='country' as broad,titled.id is not null or tech.company_id is not null as tech
 from ezjobs.jobs j
 left join ezjobs.tech_companies tech on tech.company_id=j.company_id
 left join ezjobs.browse_facts titled on titled.id=j.id and titled.tech_title
 where j.status='open' and not j.is_illustrative and j.professional_role and not j.repeated_listing
 and (j.published_at between now()-interval '21 days' and now() or (j.published_at between now()-interval '45 days' and now()
   and j.posted_precision='exact' and j.fetched_at>=now()-interval '36 hours'
   and j.source_url like 'https://%' and octet_length(j.description)>=200
   and (j.source_provider,j.source_board) in (select * from ezjobs.confirmed_boards())))
 and j.fetched_at>=now()-interval '3 days' and j.source_url like 'https://%'
 and not exists(select 1 from ezjobs.sources s where s.provider=j.source_provider and s.slug=j.source_board and not s.enabled)
 limit 60001
), markets as materialized (
 select c.id,c.name label,c.country_code,k.name country,c.lat,c.lng
 from ezjobs.cities c join ezjobs.countries k on k.code=c.country_code
 where c.enabled and k.enabled
), links as materialized (
 select a.bucket,a.id,a.company_id,a.team,a.workplace,a.tech,a.broad,o.city_id,o.id office
 from active a join ezjobs.job_offices jo on jo.job_id=a.id
 join ezjobs.offices o on o.id=jo.office_id and o.company_id=a.company_id
 join markets m on m.id=o.city_id
 union all
 select a.bucket,a.id,a.company_id,a.team,a.workplace,a.tech,true,'country:'||k.code,null
 from active a join ezjobs.countries k on k.code=a.listing_country and k.enabled
), coverage as (
 select id,company_id,team,workplace,tech,broad,bucket,array_agg(distinct city_id order by city_id) places
 from links group by id,company_id,team,workplace,tech,broad,bucket
), buckets as (
 select company_id,team,workplace,tech,broad,places,bucket,count(*) n
 from coverage group by company_id,team,workplace,tech,broad,places,bucket
), firms as (
 select c.id,c.name,c.website,c.mark,c.brand_color color,
 array(select sector from ezjobs.company_sectors s where s.company_id=c.id order by sector) sectors
 from ezjobs.companies c where c.id in (select company_id from links)
), points as (
 select distinct on(o.company_id,o.city_id) o.company_id,o.city_id,o.lat,o.lng,o.location_precision as accuracy
 from ezjobs.offices o join (select distinct office from links where not broad) l on l.office=o.id
 order by o.company_id,o.city_id,case o.location_precision when 'verified' then 1 when 'approximate' then 2 else 3 end,o.id
)
select case when (select count(*) from active)>60000 then null else json_build_object(
 'cities',(select json_agg(m order by m.label) from markets m),
 'firms',(select json_agg(f order by f.name) from firms f),
 'points',(select json_agg(p) from points p),
 'groups',(select json_agg(json_build_array(company_id,team,workplace,broad,places,n,bucket,tech::integer)) from buckets)
) end
$function$;
CREATE OR REPLACE FUNCTION public.ezjobs_geographies()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '6s'
AS $function$
 select case when exists(select from ezjobs.browse_progress where ready) then (
   with eligible as materialized (
     select f.id,f.company_id,f.cities,f.listing_country,f.detailed,f.tech_title is true or tech.company_id is not null tech
     from ezjobs.browse_facts f left join ezjobs.tech_companies tech on tech.company_id=f.company_id
     where f.fetched_at>=now()-interval '3 days' and f.published_at<=now()
       and (f.published_at>=now()-interval '21 days' or (
         f.published_at>=now()-interval '45 days' and f.posted_precision='exact'
         and f.fetched_at>=now()-interval '36 hours' and f.detailed
         and (f.provider,f.board) in (select * from ezjobs.confirmed_boards())))
       and not exists(select from ezjobs.sources s where s.provider=f.provider and s.slug=f.board and not s.enabled)
   ), counts as (
     -- Each fact has one entry per distinct city, including multi-office employers.
     select city_id,count(*) roles,count(*) filter(where f.tech) tech,count(distinct f.company_id) companies
     from eligible f cross join lateral unnest(f.cities) city_id group by city_id
   ), regional as (
     select k.code,k.name,count(*) roles,count(*) filter(where f.tech) tech,count(distinct f.company_id) companies
     from ezjobs.countries k join eligible f on f.listing_country=k.code
     where k.enabled and not exists(select from ezjobs.cities c where c.country_code=k.code and c.enabled)
       and (f.detailed or (select j.source_url like 'https://%' from ezjobs.jobs j where j.id=f.id))
     group by k.code,k.name
   )
   select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'label',c.name,'country',co.name,'country_code',co.code,
     'timezone',c.timezone,'currency',c.currency,'lat',c.lat,'lng',c.lng,'zoom',c.zoom,
     'roles',coalesce(n.roles,0),'tech',coalesce(n.tech,0),'companies',coalesce(n.companies,0)) order by coalesce(n.roles,0) desc,c.name),'[]'::jsonb)
     || (select coalesce(jsonb_agg(jsonb_build_object('id','country:'||k.code,'country_code',k.code,
       'label',k.name,'country',k.name,'roles',k.roles,'tech',k.tech,'companies',k.companies) order by k.code),'[]'::jsonb) from regional k)
   from ezjobs.cities c join ezjobs.countries co on co.code=c.country_code
   left join counts n on n.city_id=c.id where c.enabled and co.enabled
 ) else (
 select (
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',c.id,'label',c.name,'country',co.name,'country_code',co.code,
  'timezone',c.timezone,'currency',c.currency,'lat',c.lat,'lng',c.lng,'zoom',c.zoom,'roles',coalesce(n.roles,0),'companies',coalesce(n.companies,0)) order by coalesce(n.roles,0) desc,c.name),'[]'::jsonb)
 from ezjobs.cities c join ezjobs.countries co on co.code=c.country_code
 left join (select o.city_id,count(distinct j.id) as roles,count(distinct j.company_id) as companies
  from ezjobs.offices o join ezjobs.job_offices jo on jo.office_id=o.id join ezjobs.jobs j on j.id=jo.job_id
  where j.status='open' and not j.is_illustrative and j.professional_role and not j.repeated_listing and j.fetched_at>=now()-interval '3 days' and (j.published_at between now()-interval '21 days' and now() or (j.published_at between now()-interval '45 days' and now()
   and j.posted_precision='exact' and j.fetched_at>=now()-interval '36 hours'
   and j.source_url like 'https://%' and octet_length(j.description)>=200
   and (j.source_provider,j.source_board) in (select * from ezjobs.confirmed_boards())))
   and not exists(select 1 from ezjobs.sources s where s.provider=j.source_provider and s.slug=j.source_board and not s.enabled) group by o.city_id) n on n.city_id=c.id
 where c.enabled and co.enabled) ||
    (select coalesce(jsonb_agg(jsonb_build_object('id','country:'||k.code,'country_code',k.code,
      'label',k.name,'country',k.name,'roles',k.roles,'companies',k.companies) order by k.code),'[]'::jsonb) from ezjobs.regional_markets() k)
) end$function$;
commit;
