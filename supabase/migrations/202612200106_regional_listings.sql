-- A board can be approved for specific employer labels without creating offices.
-- Empty by default. Only the operator can review labels. Changed approval is
-- included in the collector's conditional request version.
set lock_timeout='2s';
alter table ezjobs.sources add column reviewed_regions jsonb not null default '{}'
 check (jsonb_typeof(reviewed_regions)='object' and octet_length(reviewed_regions::text)<=30000);
alter table ezjobs.jobs add column listing_country text references ezjobs.countries(code),
 drop constraint jobs_location_scope_check,
 add constraint jobs_location_scope_check check (
   (location_scope in ('city','country') and listing_country is null)
   or (location_scope='regional' and listing_country is not null and length(btrim(location_label))>0)
 ) not valid;
alter table ezjobs.jobs validate constraint jobs_location_scope_check;

do $$
declare
 body text:=pg_get_functiondef('public.ezjobs_claim_sources(integer,text[])'::regprocedure);
begin
 if strpos(body,'''feed_etag'',s.feed_etag,')=0 then raise exception 'Unknown claim'; end if;
 execute replace(body,'''feed_etag'',s.feed_etag,','''feed_etag'',s.feed_etag,''reviewed_regions'',s.reviewed_regions,');
 body:=pg_get_functiondef('public.ezjobs_reconcile_source(text,uuid,jsonb,integer,timestamptz,uuid,text,integer,jsonb)'::regprocedure);
 if strpos(body,'or pg_catalog.jsonb_array_length(j->''office_ids'')=0 or')=0 or
    strpos(body,'merge into ezjobs.jobs as e')=0 then raise exception 'Unknown reconcile'; end if;
 body:=replace(body,'or pg_catalog.jsonb_array_length(j->''office_ids'')=0 or',$check$
   or case when j->>'location_scope'='regional' then
      jsonb_array_length(j->'office_ids')<>0
      or (s.reviewed_regions->>(j->>'location_label')) is distinct from j->>'listing_country'
      or not exists(select from ezjobs.countries k where k.code=j->>'listing_country' and k.enabled)
      or coalesce(j->>'posted_precision','') not in ('exact','day')
      or (j->>'published_at')::timestamptz>p_started_at
      or length(btrim(coalesce(j->>'description','')))<200
      or not ezjobs.professional_role(j->>'title')
    else jsonb_array_length(j->'office_ids')=0 or j->>'listing_country' is not null end or$check$);
 body:=replace(body,'location_scope text,keep_text','location_scope text,listing_country text,keep_text');
 body:=replace(body,'e.status,e.location_scope)','e.status,e.location_scope,e.listing_country)');
 body:=replace(body,'''open'',x.scope)','''open'',x.scope,x.listing_country)');
 body:=replace(body,'location_scope=x.scope,','location_scope=x.scope,listing_country=x.listing_country,');
 body:=replace(body,'fetched_at,status,location_scope)','fetched_at,status,location_scope,listing_country)');
 if regexp_count(body,'x\.listing_country')<>3 then raise exception 'Unexpected regional merge'; end if;
 execute body;
end $$;

-- Use the normal eligibility and entitlement paths. Regional roles are never
-- eligible for a city, an area, or a mapped-office query.
do $$
declare body text; anchor text;
begin
 body:=pg_get_functiondef('ezjobs._eligible(jsonb)'::regprocedure);
 anchor:='and exists(select 1 from ezjobs.job_offices jo';
 if strpos(body,anchor)=0 or strpos(body,'end));')=0 then raise exception 'Unknown eligibility'; end if;
 body:=replace(body,anchor,$regional$and (
   (j.listing_country is not null and west is null
    and (city='world' or city='country:'||j.listing_country)
    and not coalesce((p_options->>'located_only')::boolean,false)
    and (not coalesce((p_options->>'sponsor_only')::boolean,false) or j.listing_country='GB')
    and j.listing_country in (select code from ezjobs.countries where enabled))
   or exists(select 1 from ezjobs.job_offices jo$regional$);
 execute replace(body,'end));','end)));');
 body:=pg_get_functiondef('public.ezjobs_health()'::regprocedure);
 if strpos(body,'and exists(select from ezjobs.job_offices')=0 then raise exception 'Unknown health'; end if;
 body:=replace(body,'and exists(select from ezjobs.job_offices',
   'and (j.listing_country in (select code from ezjobs.countries where enabled) or exists(select from ezjobs.job_offices');
 execute replace(body,'where jo.job_id=j.id and ct.enabled and co.enabled)','where jo.job_id=j.id and ct.enabled and co.enabled))');
 body:=pg_get_functiondef('public.ezjobs_job(text)'::regprocedure);
 execute replace(body,'if not exists(select 1 from ezjobs.jobs j join',
   'if not exists(select from ezjobs.jobs j join ezjobs.countries k on k.code=j.listing_country and k.enabled where j.id=p_id and not j.is_illustrative)
     and not exists(select 1 from ezjobs.jobs j join');
 body:=pg_get_functiondef('public.ezjobs_roles(text[])'::regprocedure);
 body:=replace(body,'and exists(select 1 from ezjobs.job_offices',
   'and (j.listing_country in (select code from ezjobs.countries where enabled) or exists(select 1 from ezjobs.job_offices');
 execute replace(body,'and c.enabled and co.enabled))','and c.enabled and co.enabled)))');
 body:=pg_get_functiondef('ezjobs._job(text,boolean)'::regprocedure);
 execute replace(body,'''location_scope'',j.location_scope,','''location_scope'',j.location_scope,''listing_country'',j.listing_country,');
end $$;

-- Extend the compact tuple only for regional jobs. Keep city rows byte compatible.
do $$
declare body text;
begin
 body:=pg_get_functiondef('public.ezjobs_directory_rows(timestamptz,timestamptz,text)'::regprocedure);
 if strpos(body,'coalesce(l.cities,''{}''::text[])')=0 then raise exception 'Unknown directory'; end if;
 body:=replace(body,'j.posted_precision,j.location_scope,',$sql$j.posted_precision,j.location_scope,
          case when j.listing_country in (select code from ezjobs.countries where enabled)
            then j.listing_country end listing_country,
          case when j.listing_country is not null then j.location_label end location_label,$sql$);
 body:=replace(body,'json_agg(json_build_array(f.id',$sql$json_agg(case when f.listing_country is not null then
   json_build_array(f.id,f.title,f.company_id,f.name,f.team,f.workplace,f.published_at,f.posted_precision,
     f.location_scope,f.salary_min,f.salary_max,f.currency,f.substantive,array[]::text[],f.listing_country,f.location_label)
   else json_build_array(f.id$sql$);
 execute replace(body,'coalesce(l.cities,''{}''::text[]))','coalesce(l.cities,''{}''::text[])) end');
 body:=pg_get_functiondef('public.ezjobs_job_page(text)'::regprocedure);
 body:=replace(body,'j.posted_precision,j.location_scope,','j.posted_precision,j.location_scope,j.listing_country,j.location_label,');
 body:=replace(body,'from candidates f join (select job_id','from candidates f left join (select job_id');
 body:=replace(body,'''cities'',p.ids','''cities'',coalesce(p.ids,''[]''::jsonb)');
 body:=replace(body,'(select jsonb_agg(distinct (to_jsonb(p)-''job_id'')) from places p)',
 $sql$(select jsonb_agg(distinct c) from (
   select (to_jsonb(p)-'job_id') c from places p
   union all select jsonb_build_object('id','country:'||k.code,'country_code',k.code,'label',k.name,'country',k.name)
   from candidates f join ezjobs.countries k on k.code=f.listing_country and k.enabled
 ) loc)$sql$);
 execute replace(body,'where exists(select 1 from places where job_id=p_id)',
   'where exists(select 1 from places where job_id=p_id) or exists(select from target t join ezjobs.countries k on k.code=t.listing_country and k.enabled)');
 body:=pg_get_functiondef('public.ezjobs_atlas()'::regprocedure);
 if strpos(body,'join markets m on m.id=o.city_id')=0 then raise exception 'Unknown atlas'; end if;
 body:=replace(body,'j.workplace,j.location_scope=','j.workplace,j.listing_country,j.location_scope=');
 execute replace(body,'join markets m on m.id=o.city_id',$sql$join markets m on m.id=o.city_id
 union all
 select a.id,a.company_id,a.team,a.workplace,true,'country:'||k.code,null
 from active a join ezjobs.countries k on k.code=a.listing_country and k.enabled$sql$);
end $$;
