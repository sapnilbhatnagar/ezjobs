-- Many cities, one admin (22 October 2026). Countries and cities beyond London are added
-- hidden (enabled=false) so boards can be collected before launch; the admin portal works by
-- company, with country and city filters and pages of 20, and adds employers in any city.

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

insert into ezjobs.countries(code,name,enabled) values('IE','Ireland',false),('US','United States',false) on conflict(code) do nothing;
insert into ezjobs.cities(id,country_code,name,timezone,currency,lat,lng,zoom,enabled) values
 ('manchester','GB','Manchester','Europe/London','GBP',53.4808,-2.2426,13,false),
 ('leeds','GB','Leeds','Europe/London','GBP',53.7997,-1.5492,13,false),
 ('milton-keynes','GB','Milton Keynes','Europe/London','GBP',52.0406,-0.7594,13,false),
 ('dublin','IE','Dublin','Europe/Dublin','EUR',53.3498,-6.2603,13,false),
 ('cork','IE','Cork','Europe/Dublin','EUR',51.8985,-8.4756,13,false),
 ('galway','IE','Galway','Europe/Dublin','EUR',53.2707,-9.0568,13,false)
on conflict(id) do nothing;

-- A company's own job portal (what a person opens), and a fresh role count per board written at
-- every read so admin filters never scan roles.
alter table ezjobs.companies add column if not exists careers_url text check (careers_url is null or (careers_url ~ '^https://' and length(careers_url)<=500));
alter table ezjobs.sources add column if not exists fresh_count integer not null default 0;
-- 'country': a country-wide role ("Remote, United Kingdom") listed at the company's office there.
alter table ezjobs.jobs add column if not exists location_scope text not null default 'city' check (location_scope in ('city','country'));
update ezjobs.sources s set fresh_count=(select count(*) from ezjobs.jobs j where j.source_provider=s.provider and j.source_board=s.slug and j.status='open' and not j.is_illustrative and j.published_at>=now()-interval '21 days');
create index if not exists companies_name_trgm on ezjobs.companies using gin (lower(name) extensions.gin_trgm_ops);
create index if not exists offices_city_company on ezjobs.offices(city_id,company_id);
create index if not exists source_offices_office on ezjobs.source_offices(office_id);

CREATE OR REPLACE FUNCTION public.ezjobs_reconcile_source(p_source_id text, p_lease uuid, p_jobs jsonb, p_fetched_count integer, p_started_at timestamp with time zone, p_run uuid, p_feed_hash text DEFAULT NULL::text, p_board_total integer DEFAULT NULL::integer, p_board_places jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '25s'
AS $function$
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
 insert into ezjobs.jobs as existing(id,company_id,title,team,department,workplace,seniority,salary_min,salary_max,currency,location_label,description,search_text,source_provider,source_board,source_job_id,source_url,published_at,posted_precision,fetched_at,status,location_scope)
 select j.id,s.company_id,j.title,j.team,j.department,j.workplace,j.seniority,j.salary_min,j.salary_max,j.currency,j.location_label,j.description,j.search_text,s.provider,s.slug,j.source_job_id,j.source_url,j.published_at,j.posted_precision,p_started_at,'open',coalesce(j.location_scope,'city')
 from pg_catalog.jsonb_to_recordset(p_jobs) as j(id text,title text,team text,department text,workplace text,seniority text,salary_min integer,salary_max integer,currency text,location_label text,description text,search_text text,source_job_id text,source_url text,published_at timestamptz,posted_precision text,location_scope text)
 on conflict(id) do update set title=excluded.title,team=excluded.team,department=excluded.department,workplace=excluded.workplace,seniority=excluded.seniority,salary_min=excluded.salary_min,salary_max=excluded.salary_max,currency=excluded.currency,location_label=excluded.location_label,description=excluded.description,search_text=excluded.search_text,source_url=excluded.source_url,published_at=case when excluded.posted_precision='unknown' then existing.published_at else excluded.published_at end,posted_precision=excluded.posted_precision,location_scope=excluded.location_scope,updated_at=now(),status='open'
 where (existing.title,existing.team,existing.department,existing.workplace,existing.seniority,existing.salary_min,existing.salary_max,existing.currency,existing.location_label,existing.description,existing.search_text,existing.source_url,existing.published_at,existing.posted_precision,existing.status,existing.location_scope)
 is distinct from (excluded.title,excluded.team,excluded.department,excluded.workplace,excluded.seniority,excluded.salary_min,excluded.salary_max,excluded.currency,excluded.location_label,excluded.description,excluded.search_text,excluded.source_url,case when excluded.posted_precision='unknown' then existing.published_at else excluded.published_at end,excluded.posted_precision,'open',excluded.location_scope);
 -- Unchanged descriptions keep their stored text/vector. Refresh evidence separately.
 update ezjobs.jobs set fetched_at=p_started_at where id=any(ids) and source_provider=s.provider and source_board=s.slug and fetched_at is distinct from p_started_at;
 -- Locations are the current source assignment, not an append-only union.
 delete from ezjobs.job_offices jo using pg_catalog.jsonb_array_elements(p_jobs) j where jo.job_id=j->>'id' and not (j->'office_ids' ? jo.office_id);
 insert into ezjobs.job_offices(job_id,office_id) select j->>'id',office from pg_catalog.jsonb_array_elements(p_jobs) j cross join lateral pg_catalog.jsonb_array_elements_text(j->'office_ids') office where exists(select 1 from ezjobs.source_offices where source_id=s.id and office_id=office) on conflict do nothing;
 -- Expand the incoming identity array once; never reparse JSON per existing row.
 update ezjobs.jobs set status='closed',updated_at=now() where source_provider=s.provider and source_board=s.slug and status='open' and id<>all(ids);
 get diagnostics closed=row_count;
 update ezjobs.sources set last_ok_at=p_started_at,last_polled_at=now(),next_poll_at=now()+ezjobs.poll_interval(s.provider,s.slug),fail_streak=0,empty_observations=0,last_error=null,status=case when n>0 then 'live' else 'empty' end,open_count=n,fresh_count=(select count(*) from ezjobs.jobs j where j.source_provider=s.provider and j.source_board=s.slug and j.status='open' and not j.is_illustrative and j.published_at>=now()-interval '21 days'),feed_hash=p_feed_hash,
  board_total=coalesce(p_board_total,board_total),board_places=coalesce(p_board_places,board_places),lease_token=null,lease_expires_at=null where id=s.id;
 insert into ezjobs.ingestion_runs(id,provider,board,started_at,finished_at,status,fetched_count,accepted_count) values(p_run,s.provider,s.slug,p_started_at,now(),'success',p_fetched_count,n);
 return pg_catalog.jsonb_build_object('accepted',n,'closed',closed,'fetched',p_fetched_count);
end $function$;

CREATE OR REPLACE FUNCTION public.ezjobs_touch_source(p_source_id text, p_lease uuid, p_feed_hash text, p_started_at timestamp with time zone, p_run uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '10s'
AS $function$
declare s ezjobs.sources; begin
 select * into s from ezjobs.sources where id=p_source_id for update;
 if exists(select 1 from ezjobs.ingestion_runs where id=p_run and provider=s.provider and board=s.slug and status='success') then return pg_catalog.jsonb_build_object('already_applied',true); end if;
 if s.id is null or not s.enabled or p_lease is null or s.lease_token is distinct from p_lease or s.lease_expires_at<now() then raise exception using errcode='PT409',message='The source lease expired'; end if;
 if p_started_at is null or p_started_at>now()+interval '1 minute' or s.last_ok_at>p_started_at then raise exception using errcode='PT409',message='A newer source snapshot exists'; end if;
 if s.feed_hash is null or p_feed_hash is distinct from s.feed_hash or s.last_ok_at is null then raise exception using errcode='PT409',message='The source needs a full snapshot'; end if;
 update ezjobs.jobs set fetched_at=p_started_at where source_provider=s.provider and source_board=s.slug and status='open' and fetched_at<p_started_at;
 update ezjobs.sources set last_ok_at=p_started_at,last_polled_at=now(),next_poll_at=now()+ezjobs.poll_interval(s.provider,s.slug),fail_streak=0,empty_observations=0,last_error=null,status=case when s.open_count>0 then 'live' else 'empty' end,fresh_count=(select count(*) from ezjobs.jobs j where j.source_provider=s.provider and j.source_board=s.slug and j.status='open' and not j.is_illustrative and j.published_at>=now()-interval '21 days'),lease_token=null,lease_expires_at=null where id=s.id;
 insert into ezjobs.ingestion_runs(id,provider,board,started_at,finished_at,status,fetched_count,accepted_count) values(p_run,s.provider,s.slug,p_started_at,now(),'success',s.open_count,s.open_count);
 return pg_catalog.jsonb_build_object('unchanged',true,'open',s.open_count);
end $function$;

CREATE OR REPLACE FUNCTION public.ezjobs_claim_sources(p_limit integer DEFAULT 12, p_ids text[] DEFAULT NULL::text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare token uuid:=gen_random_uuid(); result jsonb; begin
 if p_limit is null or p_limit<1 or p_limit>60 then raise exception 'Claim up to 60 sources'; end if;
 if p_ids is not null and pg_catalog.cardinality(p_ids)>60 then raise exception 'Claim up to 60 sources'; end if;
 with wanted as (select id from ezjobs.sources where enabled and next_poll_at<=now() and (lease_expires_at is null or lease_expires_at<now()) and (p_ids is null or id=any(p_ids)) order by next_poll_at,id limit p_limit for update skip locked), claimed as (
  update ezjobs.sources s set lease_token=token,lease_expires_at=now()+interval '2 minutes' from wanted w where s.id=w.id returning s.*)
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',s.id,'provider',s.provider,'slug',s.slug,'company_id',s.company_id,'company_name',c.name,'website',c.website,'lease',token,'feed_hash',s.feed_hash,
 'locations',(select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('office_id',o.id,'city_id',ct.id,'name',ct.name,'country',co.name,'country_code',co.code)),'[]'::jsonb) from ezjobs.source_offices so join ezjobs.offices o on o.id=so.office_id join ezjobs.cities ct on ct.id=o.city_id join ezjobs.countries co on co.code=ct.country_code where so.source_id=s.id))),'[]'::jsonb)
 into result from claimed s join ezjobs.companies c on c.id=s.company_id;
 return result;
end $function$;

create or replace function ezjobs.careers_url(p_company text) returns text
language sql stable security definer set search_path='' as $$
 select coalesce(
  (select c.careers_url from ezjobs.companies c where c.id=p_company),
  (select ezjobs.board_url(s.provider,s.slug) from ezjobs.sources s where s.company_id=p_company and s.enabled order by s.open_count desc,s.id limit 1))
$$;

CREATE OR REPLACE FUNCTION ezjobs._job(p_id text, p_full boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select pg_catalog.jsonb_build_object('id',j.id,'title',j.title,'team',j.team,'department',j.department,'workplace',j.workplace,'seniority',j.seniority,
 'salary_min',j.salary_min,'salary_max',j.salary_max,'currency',j.currency,'published_at',j.published_at,'posted_precision',j.posted_precision,'location_scope',j.location_scope,'first_seen_at',j.first_seen_at,'source_url',j.source_url,
 'fetched_at',j.fetched_at,'status',j.status,'location_label',j.location_label,'excerpt',left(j.description,480),'description',case when p_full then j.description else null end,
 'company',(select pg_catalog.jsonb_build_object('id',c.id,'name',c.name,'website',c.website,'careers_url',ezjobs.careers_url(c.id),'industry',c.industry,'stage',c.stage,'size',c.size,'description',c.description,'brand_color',c.brand_color,'brand_ink',c.brand_ink,'mark',c.mark) from ezjobs.companies c where c.id=j.company_id),
 'offices',(select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',o.id,'city_id',o.city_id,'area',o.area,'lat',o.lat,'lng',o.lng,'location_precision',o.location_precision)),'[]'::jsonb) from ezjobs.job_offices jo join ezjobs.offices o on o.id=jo.office_id where jo.job_id=j.id))
 from ezjobs.jobs j where j.id=p_id and not j.is_illustrative
$function$;


-- Countries and their cities for the admin filters, public or not, with how much each holds.
create function public.ezjobs_admin_geographies() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb; begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('code',co.code,'name',co.name,'public',co.enabled,
  'cities',(select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',ct.id,'name',ct.name,'public',ct.enabled and co.enabled,'lat',ct.lat,'lng',ct.lng,
     'companies',(select count(distinct o.company_id) from ezjobs.offices o where o.city_id=ct.id)) order by ct.name),'[]'::jsonb)
   from ezjobs.cities ct where ct.country_code=co.code)) order by co.enabled desc,co.name),'[]'::jsonb)
 into result from ezjobs.countries co;
 return result;
end $$;

-- Companies for the admin portal: filtered by country, city, status and search, sorted, in pages.
create function public.ezjobs_admin_companies(p jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path='' set statement_timeout='8s' as $$
declare v_country text:=nullif(p->>'country',''); v_city text:=nullif(p->>'city',''); v_status text:=coalesce(nullif(p->>'status',''),'all');
 v_q text:=lower(btrim(coalesce(p->>'q',''))); v_sort text:=coalesce(nullif(p->>'sort',''),'name');
 v_size integer:=coalesce((p->>'size')::integer,20); v_page integer:=coalesce((p->>'page')::integer,1); result jsonb;
begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 if v_status not in ('all','failing','off','quiet','unreadable','due') or v_sort not in ('name','fresh','recent','failing')
  or v_size not between 1 and 50 or v_page not between 1 and 10000 or length(v_q)>120 then
  raise exception using errcode='22023',message='Invalid page'; end if;
 with scoped as (
  select c.id,c.name,c.website,c.careers_url from ezjobs.companies c
  where (v_q='' or lower(c.name) like '%'||v_q||'%' or exists(select 1 from ezjobs.sources s where s.company_id=c.id and lower(s.slug) like '%'||v_q||'%'))
   and ((v_city is null and v_country is null) or exists(select 1 from ezjobs.offices o join ezjobs.cities ct on ct.id=o.city_id
     where o.company_id=c.id and (v_city is null or o.city_id=v_city) and (v_country is null or ct.country_code=v_country)))
 ), stats as (
  select sc.id,sc.name,sc.website,sc.careers_url,
   count(s.id) filter (where s.enabled) as boards_on,count(s.id) filter (where not s.enabled) as boards_off,
   count(s.id) filter (where s.enabled and s.status='retry') as failing,
   coalesce(sum(s.fresh_count) filter (where s.enabled),0) as fresh,coalesce(sum(s.open_count) filter (where s.enabled),0) as open,
   max(s.last_ok_at) as last_read,coalesce(bool_or(s.enabled and s.next_poll_at<=now()),false) as due
  from scoped sc left join ezjobs.sources s on s.company_id=sc.id group by sc.id,sc.name,sc.website,sc.careers_url
 ), filtered as (
  select * from stats where case v_status when 'failing' then failing>0 when 'off' then boards_off>0 and boards_on=0
   when 'quiet' then boards_on>0 and fresh=0 when 'unreadable' then boards_on+boards_off=0 when 'due' then due else true end
 ), paged as (
  select f.*,row_number() over (order by
    case when v_sort='fresh' then f.fresh end desc nulls last,
    case when v_sort='recent' then f.last_read end desc nulls last,
    case when v_sort='failing' then f.failing end desc nulls last,
    lower(f.name),f.id) as rank
  from filtered f order by rank limit v_size offset (v_page-1)*v_size
 )
 select pg_catalog.jsonb_build_object(
  'total',(select count(*) from filtered),'page',v_page,'size',v_size,
  'summary',(select pg_catalog.jsonb_build_object('companies',count(*),'boards',coalesce(sum(boards_on),0),'failing',count(*) filter (where failing>0),
    'fresh',coalesce(sum(fresh),0),'open',coalesce(sum(open),0),'unreadable',count(*) filter (where boards_on+boards_off=0),'due',count(*) filter (where due),'last_read',max(last_read)) from stats),
  'rows',coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',pg.id,'name',pg.name,'website',pg.website,'careers_url',pg.careers_url,
    'fresh',pg.fresh,'open',pg.open,'failing',pg.failing,'last_read',pg.last_read,
    'cities',(select coalesce(pg_catalog.jsonb_agg(distinct ct.name),'[]'::jsonb) from ezjobs.offices o join ezjobs.cities ct on ct.id=o.city_id where o.company_id=pg.id),
    'boards',(select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',s.id,'provider',s.provider,'slug',s.slug,'enabled',s.enabled,'status',s.status,
       'open',s.open_count,'fresh',s.fresh_count,'board_total',s.board_total,'last_ok_at',s.last_ok_at,'next_poll_at',s.next_poll_at,'last_error',s.last_error,
       'url',ezjobs.board_url(s.provider,s.slug),
       'cities',(select coalesce(pg_catalog.jsonb_agg(ct.name order by ct.name),'[]'::jsonb) from ezjobs.source_offices so join ezjobs.offices o on o.id=so.office_id join ezjobs.cities ct on ct.id=o.city_id where so.source_id=s.id))
      order by s.id),'[]'::jsonb) from ezjobs.sources s where s.company_id=pg.id))
   order by pg.rank) from paged pg),'[]'::jsonb)
 ) into result;
 return result;
end $$;

-- Add an employer: a new company or an existing one (company_id), in any city, with a readable
-- board (provider + slug) or only its job portal link, saved for a connector to come.
drop function public.ezjobs_admin_add_source(jsonb);
create function public.ezjobs_admin_add_employer(p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_provider text:=nullif(p->>'provider',''); v_slug text:=nullif(btrim(coalesce(p->>'slug','')),''); v_name text:=btrim(coalesce(p->>'name',''));
 v_website text:=nullif(p->>'website',''); v_portal text:=nullif(p->>'careers_url',''); v_city text:=coalesce(nullif(p->>'city',''),'london');
 v_lat float8:=(p->>'lat')::float8; v_lng float8:=(p->>'lng')::float8; v_existing text:=nullif(p->>'company_id_existing','');
 v_company text; v_office text; v_source text; v_who text; c ezjobs.cities;
begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 select * into c from ezjobs.cities where id=v_city;
 if c.id is null or v_lat is null or v_lng is null or abs(v_lat-c.lat)>0.5 or abs(v_lng-c.lng)>0.8
  or (v_provider is null)<>(v_slug is null)
  or (v_provider is not null and (v_provider not in ('greenhouse','lever','ashby','workable','smartrecruiters','workday','recruitee','breezy') or v_slug!~'^[A-Za-z0-9][A-Za-z0-9_/-]{0,119}$'))
  or (v_portal is not null and (v_portal!~'^https://[^ ]{3,}$' or length(v_portal)>500))
  or (v_provider is null and v_portal is null)
  or (v_existing is null and (length(v_name) not between 1 and 180 or v_website is null or v_website!~'^https://[^ ]{3,}$' or length(v_website)>300
      or coalesce(p->>'company_id','')!~'^[a-z0-9-]{1,90}$'))
 then raise exception using errcode='22023',message='Check the employer details'; end if;
 if v_provider is not null then
  v_source:=v_provider||':'||v_slug;
  if exists(select 1 from ezjobs.sources s where s.id=v_source or (s.provider=v_provider and s.slug=v_slug)) then
   raise exception using errcode='23505',message='That board is already listed'; end if;
 end if;
 if v_existing is not null then
  select co.id into v_company from ezjobs.companies co where co.id=v_existing;
  if v_company is null then raise exception using errcode='P0002',message='No such company'; end if;
 else
  select co.id into v_company from ezjobs.companies co where lower(co.name)=lower(v_name) order by co.id limit 1;
  if v_company is null then
   v_company:=p->>'company_id';
   if exists(select 1 from ezjobs.companies co where co.id=v_company) then v_company:=left(v_company,90)||'-'||coalesce(v_provider,'site'); end if;
   insert into ezjobs.companies(id,name,website,mark,careers_url) values(v_company,v_name,v_website,upper(left(v_name,1)),v_portal);
  end if;
 end if;
 if v_portal is not null then update ezjobs.companies set careers_url=v_portal where id=v_company and careers_url is null; end if;
 select o.id into v_office from ezjobs.offices o where o.company_id=v_company and o.city_id=v_city order by o.id limit 1;
 if v_office is null then
  v_office:=left(v_city||'-'||v_company,120);
  insert into ezjobs.offices(id,company_id,city_id,area,lat,lng,location_precision,source_reference)
  values(v_office,v_company,v_city,c.name,v_lat,v_lng,'city',c.name||' city-wide display layout v1; office location unconfirmed');
 end if;
 if v_provider is not null then
  select u.email into v_who from auth.users u where u.id=auth.uid();
  insert into ezjobs.sources(id,company_id,provider,slug,provenance,identity_status)
  values(v_source,v_company,v_provider,v_slug,'Added in the admin portal by '||coalesce(v_who,'an administrator')||' on '||to_char(now(),'YYYY-MM-DD'),'curated');
  insert into ezjobs.source_offices(source_id,office_id) values(v_source,v_office);
 end if;
 return pg_catalog.jsonb_build_object('company_id',v_company,'office_id',v_office,'source_id',v_source);
end $$;

-- An existing board can also be read for another city the company hires in.
create function public.ezjobs_admin_add_board_city(p_source text,p_city text,p_lat float8,p_lng float8) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s ezjobs.sources; c ezjobs.cities; v_office text; begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 select * into s from ezjobs.sources where id=p_source; select * into c from ezjobs.cities where id=p_city;
 if s.id is null or c.id is null or abs(p_lat-c.lat)>0.5 or abs(p_lng-c.lng)>0.8 then raise exception using errcode='22023',message='Check the board and city'; end if;
 select o.id into v_office from ezjobs.offices o where o.company_id=s.company_id and o.city_id=c.id order by o.id limit 1;
 if v_office is null then
  v_office:=left(c.id||'-'||s.company_id,120);
  insert into ezjobs.offices(id,company_id,city_id,area,lat,lng,location_precision,source_reference)
  values(v_office,s.company_id,c.id,c.name,p_lat,p_lng,'city',c.name||' city-wide display layout v1; office location unconfirmed');
 end if;
 insert into ezjobs.source_offices(source_id,office_id) values(s.id,v_office) on conflict do nothing;
 update ezjobs.sources set next_poll_at=now() where id=s.id;
 return pg_catalog.jsonb_build_object('office_id',v_office);
end $$;

drop function public.ezjobs_admin_sources(text,text,integer,integer);
revoke all on function public.ezjobs_admin_geographies(),public.ezjobs_admin_companies(jsonb),public.ezjobs_admin_add_employer(jsonb),
 public.ezjobs_admin_add_board_city(text,text,float8,float8) from public,anon;
grant execute on function public.ezjobs_admin_geographies(),public.ezjobs_admin_companies(jsonb),public.ezjobs_admin_add_employer(jsonb),
 public.ezjobs_admin_add_board_city(text,text,float8,float8) to authenticated,service_role;
