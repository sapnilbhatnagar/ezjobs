-- Teamtailor and BambooHR boards, the Home Office sponsor register, visa sponsor badges and a
-- filter, and employer suggestions found from the register (22 October 2026).

-- 1. Two more job board providers. A Teamtailor slug may be the employer's own careers host.
alter table ezjobs.jobs drop constraint if exists jobs_source_provider_check;
alter table ezjobs.jobs add constraint jobs_source_provider_check check(source_provider in ('greenhouse','lever','ashby','workable','smartrecruiters','workday','recruitee','breezy','teamtailor','bamboohr'));

create or replace function ezjobs.board_url(p_provider text,p_slug text) returns text
language sql immutable set search_path='' as $$
 select case p_provider
  when 'greenhouse' then 'https://job-boards.greenhouse.io/'||p_slug
  when 'lever' then 'https://jobs.lever.co/'||p_slug
  when 'ashby' then 'https://jobs.ashbyhq.com/'||p_slug
  when 'workable' then 'https://apply.workable.com/'||p_slug||'/'
  when 'smartrecruiters' then 'https://careers.smartrecruiters.com/'||p_slug
  when 'recruitee' then 'https://'||p_slug||'.recruitee.com/'
  when 'breezy' then 'https://'||p_slug||'.breezy.hr/'
  when 'teamtailor' then 'https://'||case when p_slug like '%.%' then p_slug else p_slug||'.teamtailor.com' end||'/jobs'
  when 'bamboohr' then 'https://'||p_slug||'.bamboohr.com/careers'
  when 'workday' then 'https://'||split_part(p_slug,'/',1)||'.'||coalesce(nullif(split_part(p_slug,'/',3),''),'wd1')||'.myworkdayjobs.com/'||split_part(p_slug,'/',2)
 end
$$;

create or replace function public.ezjobs_admin_add_employer(p jsonb) returns jsonb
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
  or (v_provider is not null and (v_provider not in ('greenhouse','lever','ashby','workable','smartrecruiters','workday','recruitee','breezy','teamtailor','bamboohr') or v_slug!~'^[A-Za-z0-9][A-Za-z0-9_./-]{0,119}$'))
  or (v_portal is not null and (v_portal!~'^https://[^ ]{3,}$' or length(v_portal)>500))
  or (v_provider is null and v_portal is null)
  or (v_existing is null and (length(v_name) not between 1 and 180 or (v_website is null and v_provider is null) or v_website!~'^https://[^ ]{3,}$' or length(v_website)>300
      or coalesce(p->>'company_id','')!~'^[a-z0-9-]{1,90}$'))
 then raise exception using errcode='22023',message='Check the employer details'; end if;
 if v_provider is not null then
  v_source:=v_provider||':'||v_slug;
  -- With no website given, the employer's job board stands in (its logo comes from the board).
  v_website:=coalesce(v_website,ezjobs.board_url(v_provider,v_slug));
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

-- 2. The register, loaded weekly as a whole new generation and swapped in at the end.
create table ezjobs.sponsor_register(
 id bigint generated always as identity primary key,
 generation integer not null,
 name text not null check(length(name) between 1 and 300),
 norm text not null, key text not null, trading text,
 town text not null default '', county text not null default '', london boolean not null default false,
 rating text not null, routes text[] not null default '{}'
);
create index sponsor_register_norm on ezjobs.sponsor_register(generation,norm text_pattern_ops);
create index sponsor_register_key on ezjobs.sponsor_register(generation,key);
create index sponsor_register_trading on ezjobs.sponsor_register(generation,trading) where trading is not null;
create index sponsor_register_search on ezjobs.sponsor_register using gin(norm extensions.gin_trgm_ops);
alter table ezjobs.sponsor_register enable row level security;

create table ezjobs.sponsor_register_meta(
 only_row boolean primary key default true check(only_row),
 generation integer not null default 0, next_generation integer not null default 0,
 source_url text, published_at timestamptz, organisations integer, row_count integer, loaded_at timestamptz,
 probe_enabled boolean not null default true
);
insert into ezjobs.sponsor_register_meta default values;
alter table ezjobs.sponsor_register_meta enable row level security;

-- Which register organisation an employer is. Exact and trading-name matches are shown; brand
-- matches ("Monzo" and "Monzo Bank Ltd") wait for an administrator; decisions are kept.
create table ezjobs.company_sponsors(
 company_id text primary key references ezjobs.companies on delete cascade,
 register_name text, town text, rating text, routes text[] not null default '{}',
 match text not null check(match in ('exact','trading','brand','admin','none')),
 status text not null check(status in ('confirmed','review','rejected')),
 decided_by text, decided_at timestamptz, updated_at timestamptz not null default now()
);
create index company_sponsors_status on ezjobs.company_sponsors(status);
create index company_sponsors_register on ezjobs.company_sponsors(register_name);
alter table ezjobs.company_sponsors enable row level security;

create function ezjobs.company_sponsor(p_company text) returns jsonb
language sql stable security definer set search_path='' as $$
 select pg_catalog.jsonb_build_object('name',cs.register_name,'town',cs.town,'rating',cs.rating,'routes',cs.routes)
 from ezjobs.company_sponsors cs where cs.company_id=p_company and cs.status='confirmed' and cs.register_name is not null
$$;

create function public.ezjobs_sponsor_meta() returns jsonb
language sql stable security definer set search_path='' as $$
 select pg_catalog.to_jsonb(m) from ezjobs.sponsor_register_meta m
$$;

create function public.ezjobs_sponsor_begin() returns integer
language plpgsql security definer set search_path='' as $$
declare g integer; begin
 update ezjobs.sponsor_register_meta set next_generation=greatest(generation,next_generation)+1 returning next_generation into g;
 delete from ezjobs.sponsor_register where generation=g;
 return g;
end $$;

create function public.ezjobs_sponsor_load(p_generation integer,p_rows jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare n integer; begin
 if p_generation<>(select next_generation from ezjobs.sponsor_register_meta) then raise exception using errcode='22023',message='Not the generation being loaded'; end if;
 if pg_catalog.jsonb_typeof(p_rows)<>'array' or pg_catalog.jsonb_array_length(p_rows)>5000 then raise exception using errcode='22023',message='Load up to 5000 rows at a time'; end if;
 insert into ezjobs.sponsor_register(generation,name,norm,key,trading,town,county,london,rating,routes)
 select p_generation,left(r.name,300),left(r.norm,300),left(r.key,300),left(r.trading,300),left(coalesce(r.town,''),120),left(coalesce(r.county,''),120),coalesce(r.london,false),left(r.rating,40),coalesce(r.routes,'{}')
 from pg_catalog.jsonb_to_recordset(p_rows) as r(name text,norm text,key text,trading text,town text,county text,london boolean,rating text,routes text[])
 where r.name is not null and r.norm is not null and r.key is not null and r.rating is not null;
 get diagnostics n=row_count;
 return n;
end $$;

create function public.ezjobs_sponsor_finish(p_generation integer,p_meta jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare n integer; begin
 if p_generation<>(select next_generation from ezjobs.sponsor_register_meta) then raise exception using errcode='22023',message='Not the generation being loaded'; end if;
 select count(*) into n from ezjobs.sponsor_register where generation=p_generation;
 if n<1000 then raise exception using errcode='22023',message='Register load looks incomplete'; end if;
 update ezjobs.sponsor_register_meta set generation=p_generation,source_url=left(p_meta->>'source_url',500),published_at=(p_meta->>'published_at')::timestamptz,
  organisations=(p_meta->>'organisations')::integer,row_count=n,loaded_at=now();
 delete from ezjobs.sponsor_register where generation<>p_generation;
 return pg_catalog.jsonb_build_object('generation',p_generation,'rows',n);
end $$;

-- Register rows that could be one of these names: same name, same name without spaces, the name
-- it trades as, or the name followed by more words. Up to 50 per name.
create function public.ezjobs_sponsor_candidates(p_keys text[]) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(pg_catalog.jsonb_agg(distinct pg_catalog.jsonb_build_object('id',r.id,'name',r.name,'norm',r.norm,'key',r.key,'trading',r.trading,
  'town',r.town,'county',r.county,'london',r.london,'rating',r.rating,'routes',r.routes)),'[]'::jsonb)
 from pg_catalog.unnest(p_keys[1:400]) k
 cross join lateral (
  select r.* from ezjobs.sponsor_register r join ezjobs.sponsor_register_meta m on r.generation=m.generation
  where k ~ '^[a-z0-9 ]{2,200}$'
   and (r.norm=k or r.key=replace(k,' ','') or r.trading=k or r.norm like k||' %')
  limit 50) r
$$;

create function public.ezjobs_sponsor_companies() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',c.id,'name',c.name,
  'cities',(select coalesce(pg_catalog.jsonb_agg(distinct o.city_id),'[]'::jsonb) from ezjobs.offices o where o.company_id=c.id))),'[]'::jsonb)
 from ezjobs.companies c where exists(select 1 from ezjobs.offices o where o.company_id=c.id)
$$;

-- Automatic matches for these companies. An administrator's decision is never overwritten.
create function public.ezjobs_sponsor_set_matches(p_rows jsonb,p_ids text[]) returns integer
language plpgsql security definer set search_path='' as $$
declare n integer; begin
 if pg_catalog.jsonb_typeof(p_rows)<>'array' then raise exception using errcode='22023',message='Matches must be a list'; end if;
 delete from ezjobs.company_sponsors cs where cs.company_id=any(p_ids) and cs.decided_by is null
  and not exists(select 1 from pg_catalog.jsonb_array_elements(p_rows) r where r->>'company_id'=cs.company_id);
 insert into ezjobs.company_sponsors(company_id,register_name,town,rating,routes,match,status,updated_at)
 select r.company_id,r.register_name,r.town,r.rating,coalesce(r.routes,'{}'),r.match,case when r.match='brand' then 'review' else 'confirmed' end,now()
 from pg_catalog.jsonb_to_recordset(p_rows) as r(company_id text,register_name text,town text,rating text,routes text[],match text)
 where r.match in ('exact','trading','brand') and exists(select 1 from ezjobs.companies c where c.id=r.company_id)
 on conflict(company_id) do update set register_name=excluded.register_name,town=excluded.town,rating=excluded.rating,routes=excluded.routes,
  match=excluded.match,status=excluded.status,updated_at=now()
 where ezjobs.company_sponsors.decided_by is null;
 get diagnostics n=row_count;
 return n;
end $$;

-- 3. Visa sponsors in the catalogue: on each role's company, and a filter.
CREATE OR REPLACE FUNCTION ezjobs._job(p_id text, p_full boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select pg_catalog.jsonb_build_object('id',j.id,'title',j.title,'team',j.team,'department',j.department,'workplace',j.workplace,'seniority',j.seniority,
 'salary_min',j.salary_min,'salary_max',j.salary_max,'currency',j.currency,'published_at',j.published_at,'posted_precision',j.posted_precision,'location_scope',j.location_scope,'first_seen_at',j.first_seen_at,'source_url',j.source_url,
 'fetched_at',j.fetched_at,'status',j.status,'location_label',j.location_label,'excerpt',left(j.description,480),'description',case when p_full then j.description else null end,
 'company',(select pg_catalog.jsonb_build_object('id',c.id,'name',c.name,'website',c.website,'careers_url',ezjobs.careers_url(c.id),'industry',c.industry,'stage',c.stage,'size',c.size,'description',c.description,'brand_color',c.brand_color,'brand_ink',c.brand_ink,'mark',c.mark,'sponsor',ezjobs.company_sponsor(c.id)) from ezjobs.companies c where c.id=j.company_id),
 'offices',(select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',o.id,'city_id',o.city_id,'area',o.area,'lat',o.lat,'lng',o.lng,'location_precision',o.location_precision)),'[]'::jsonb) from ezjobs.job_offices jo join ezjobs.offices o on o.id=jo.office_id where jo.job_id=j.id))
 from ezjobs.jobs j where j.id=p_id and not j.is_illustrative
$function$;

create or replace function ezjobs._eligible(p_options jsonb) returns table(id text,score numeric)
language plpgsql stable security definer set search_path='' as $function$
declare city text:=coalesce(p_options->>'city','london'); query text:=coalesce(p_options->>'query',''); sort text:=coalesce(p_options->>'sort','recent'); west float8:=(p_options->>'west')::float8; south float8:=(p_options->>'south')::float8; east float8:=(p_options->>'east')::float8; north float8:=(p_options->>'north')::float8;
 roles text[]:='{}'; want_sector text:=nullif(p_options->>'sector',''); intent boolean; tsq tsquery; posted_days integer;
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
 and exists(select 1 from ezjobs.job_offices jo join ezjobs.offices o on o.id=jo.office_id join ezjobs.cities c on c.id=o.city_id join ezjobs.countries co on co.code=c.country_code where jo.job_id=j.id and (not coalesce((p_options->>'located_only')::boolean,false) or o.location_precision<>'city') and c.id=city and c.enabled and co.enabled and (west is null or case when west<=east then o.coordinates<@pg_catalog.box(pg_catalog.point(west,south),pg_catalog.point(east,north)) else o.coordinates<@pg_catalog.box(pg_catalog.point(west,south),pg_catalog.point(180,north)) or o.coordinates<@pg_catalog.box(pg_catalog.point(-180,south),pg_catalog.point(east,north)) end));
end $function$;

-- 4. Employer suggestions: London licensed sponsors whose names lead to a public job board with
-- London or UK-wide roles. Checked slowly in the background; administrators review each one.
create table ezjobs.sponsor_probes(
 norm text primary key, register_name text not null, probed_at timestamptz not null default now(), found integer not null default 0
);
alter table ezjobs.sponsor_probes enable row level security;
create table ezjobs.employer_suggestions(
 id bigint generated always as identity primary key,
 register_name text not null, norm text not null, town text, rating text, routes text[] not null default '{}',
 provider text not null, slug text not null, city_id text not null default 'london',
 board_total integer not null default 0, here integer not null default 0, fresh integer not null default 0,
 sample jsonb not null default '[]',
 status text not null default 'new' check(status in ('new','added','dismissed')),
 found_at timestamptz not null default now(), decided_at timestamptz, decided_by text,
 unique(provider,slug)
);
create index employer_suggestions_status on ezjobs.employer_suggestions(status,fresh desc,here desc,found_at desc);
alter table ezjobs.employer_suggestions enable row level security;

-- The next London Skilled Worker sponsors to check, likeliest employers of office roles first.
create function public.ezjobs_probe_claim(p_limit integer default 12) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb; begin
 if p_limit<1 or p_limit>60 then raise exception using errcode='22023',message='Claim up to 60'; end if;
 if not (select probe_enabled from ezjobs.sponsor_register_meta) then return '[]'::jsonb; end if;
 with picked as (
  select distinct on (r.norm) r.norm,r.name,r.town,r.rating,r.routes,
   (r.norm ~ '\m(technolog\w*|tech|labs?|software|digital|data|ai|analytics|capital|bank|payments?|fintech|health|bio\w*|therapeutics|robotics|security|cloud|games|studios?|media|energy|insurance|ventures|systems|platforms?|networks?|markets|trading|research|engineering|consulting|partners|financial)\M')::integer as score
  from ezjobs.sponsor_register r join ezjobs.sponsor_register_meta m on r.generation=m.generation
  where r.london and 'Skilled Worker'=any(r.routes) and length(r.norm) between 3 and 80
   and not exists(select 1 from ezjobs.sponsor_probes p where p.norm=r.norm)
   and not exists(select 1 from ezjobs.company_sponsors cs where cs.register_name=r.name)
  order by r.norm,r.name
 ), ordered as (select * from picked order by score desc,length(name),norm limit p_limit),
 claimed as (insert into ezjobs.sponsor_probes(norm,register_name) select norm,name from ordered on conflict do nothing returning norm)
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('norm',o.norm,'name',o.name,'town',o.town,'rating',o.rating,'routes',o.routes)),'[]'::jsonb)
 into result from ordered o join claimed c on c.norm=o.norm;
 return result;
end $$;

create function public.ezjobs_probe_record(p_rows jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare n integer; begin
 if pg_catalog.jsonb_typeof(p_rows)<>'array' or pg_catalog.jsonb_array_length(p_rows)>200 then raise exception using errcode='22023',message='Record up to 200'; end if;
 update ezjobs.sponsor_probes p set found=f.found,probed_at=now()
 from (select r->>'norm' as norm,count(*) filter (where r->>'provider' is not null)::integer as found from pg_catalog.jsonb_array_elements(p_rows) r group by 1) f where p.norm=f.norm;
 insert into ezjobs.employer_suggestions(register_name,norm,town,rating,routes,provider,slug,board_total,here,fresh,sample)
 select r.register_name,r.norm,r.town,r.rating,coalesce(r.routes,'{}'),r.provider,r.slug,coalesce(r.board_total,0),coalesce(r.here,0),coalesce(r.fresh,0),coalesce(r.sample,'[]')
 from pg_catalog.jsonb_to_recordset(p_rows) as r(register_name text,norm text,town text,rating text,routes text[],provider text,slug text,board_total integer,here integer,fresh integer,sample jsonb)
 where r.provider in ('greenhouse','lever','ashby','workable','smartrecruiters','recruitee','teamtailor','bamboohr') and r.slug ~ '^[a-z0-9][a-z0-9-]{1,79}$' and r.here>0
  and r.register_name is not null and r.norm is not null
  and not exists(select 1 from ezjobs.sources s where s.provider=r.provider and lower(s.slug)=lower(r.slug))
 on conflict(provider,slug) do update set board_total=excluded.board_total,here=excluded.here,fresh=excluded.fresh,sample=excluded.sample,found_at=now()
 where ezjobs.employer_suggestions.status='new';
 get diagnostics n=row_count;
 return n;
end $$;

-- 5. Administrators: the register, sponsor matches and suggestions.
create function public.ezjobs_admin_sponsor_status() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare m ezjobs.sponsor_register_meta; begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 select * into m from ezjobs.sponsor_register_meta;
 return pg_catalog.jsonb_build_object(
  'source_url',m.source_url,'published_at',m.published_at,'loaded_at',m.loaded_at,'organisations',m.organisations,'rows',m.row_count,
  'probe_enabled',m.probe_enabled,
  'matches',(select pg_catalog.jsonb_build_object(
    'confirmed',count(*) filter (where cs.status='confirmed'),'review',count(*) filter (where cs.status='review'),
    'rejected',count(*) filter (where cs.status='rejected')) from ezjobs.company_sponsors cs),
  'companies',(select count(*) from ezjobs.companies c where exists(select 1 from ezjobs.offices o where o.company_id=c.id)),
  'london_sponsors',(select count(distinct r.norm) from ezjobs.sponsor_register r where r.generation=m.generation and r.london and 'Skilled Worker'=any(r.routes)),
  'probed',(select count(*) from ezjobs.sponsor_probes),
  'probed_today',(select count(*) from ezjobs.sponsor_probes p where p.probed_at>now()-interval '24 hours'),
  'suggestions',(select pg_catalog.jsonb_build_object('new',count(*) filter (where s.status='new'),'added',count(*) filter (where s.status='added'),
    'dismissed',count(*) filter (where s.status='dismissed')) from ezjobs.employer_suggestions s));
end $$;

-- Employers and their sponsor match, paged: review, confirmed, rejected or unmatched.
create function public.ezjobs_admin_sponsors(p jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_status text:=coalesce(nullif(p->>'status',''),'review'); q text:=lower(btrim(coalesce(p->>'q','')));
 v_size integer:=coalesce((p->>'size')::integer,20); v_page integer:=greatest(coalesce((p->>'page')::integer,1),1); result jsonb; begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 if v_status not in ('review','confirmed','rejected','unmatched') or v_size not between 1 and 50 or length(q)>120 then raise exception using errcode='22023',message='Invalid page'; end if;
 with rows as (
  select c.id,c.name,cs.register_name,cs.town,cs.rating,cs.routes,cs.match,cs.status,cs.decided_by,
   (select coalesce(pg_catalog.jsonb_agg(distinct ct.name),'[]'::jsonb) from ezjobs.offices o join ezjobs.cities ct on ct.id=o.city_id where o.company_id=c.id) as cities
  from ezjobs.companies c left join ezjobs.company_sponsors cs on cs.company_id=c.id
  where exists(select 1 from ezjobs.offices o where o.company_id=c.id)
   and (q='' or lower(c.name) like '%'||q||'%' or lower(coalesce(cs.register_name,'')) like '%'||q||'%')
   and case v_status when 'unmatched' then cs.company_id is null else cs.status=v_status end
 )
 select pg_catalog.jsonb_build_object('total',(select count(*) from rows),'page',v_page,'size',v_size,
  'rows',coalesce((select pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x) order by x.name) from (select * from rows order by name limit v_size offset (v_page-1)*v_size) x),'[]'::jsonb))
 into result;
 return result;
end $$;

create function public.ezjobs_admin_sponsor_search(p_q text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare q text:=lower(regexp_replace(coalesce(p_q,''),'[^a-zA-Z0-9 ]+',' ','g')); begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 q:=btrim(regexp_replace(q,'\s+',' ','g'));
 if length(q)<2 or length(q)>120 then return '[]'::jsonb; end if;
 return (select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',x.id,'name',x.name,'town',x.town,'rating',x.rating,'routes',x.routes) order by x.rank),'[]'::jsonb)
  from (select r.id,r.name,r.town,r.rating,r.routes,(case when r.norm like q||'%' then 0 else 1 end)+(case when r.london then 0 else 0.5 end)-extensions.similarity(r.norm,q) as rank
   from ezjobs.sponsor_register r join ezjobs.sponsor_register_meta m on r.generation=m.generation
   where r.norm like '%'||q||'%' order by rank limit 12) x);
end $$;

-- Confirm a match (optionally choosing another register entry), or say the employer is not a
-- licensed sponsor (rejected). Either way the decision survives every register reload.
create function public.ezjobs_admin_set_sponsor(p_company text,p_status text,p_register_id bigint default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r ezjobs.sponsor_register; v_who text; begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 if p_status not in ('confirmed','rejected') or not exists(select 1 from ezjobs.companies c where c.id=p_company) then raise exception using errcode='22023',message='Check the employer'; end if;
 select u.email into v_who from auth.users u where u.id=auth.uid();
 if p_status='rejected' then
  insert into ezjobs.company_sponsors(company_id,match,status,decided_by,decided_at) values(p_company,'none','rejected',coalesce(v_who,'admin'),now())
  on conflict(company_id) do update set register_name=null,town=null,rating=null,routes='{}',match='none',status='rejected',decided_by=excluded.decided_by,decided_at=now(),updated_at=now();
 elsif p_register_id is not null then
  select * into r from ezjobs.sponsor_register where id=p_register_id and generation=(select generation from ezjobs.sponsor_register_meta);
  if r.id is null then raise exception using errcode='P0002',message='No such register entry'; end if;
  insert into ezjobs.company_sponsors(company_id,register_name,town,rating,routes,match,status,decided_by,decided_at)
  values(p_company,r.name,r.town,r.rating,r.routes,'admin','confirmed',coalesce(v_who,'admin'),now())
  on conflict(company_id) do update set register_name=excluded.register_name,town=excluded.town,rating=excluded.rating,routes=excluded.routes,
   match='admin',status='confirmed',decided_by=excluded.decided_by,decided_at=now(),updated_at=now();
 else
  update ezjobs.company_sponsors set status='confirmed',decided_by=coalesce(v_who,'admin'),decided_at=now(),updated_at=now()
  where company_id=p_company and register_name is not null;
  if not found then raise exception using errcode='P0002',message='No match to confirm'; end if;
 end if;
 return ezjobs.company_sponsor(p_company);
end $$;

create function public.ezjobs_admin_suggestions(p jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_status text:=coalesce(nullif(p->>'status',''),'new'); q text:=lower(btrim(coalesce(p->>'q','')));
 v_size integer:=coalesce((p->>'size')::integer,20); v_page integer:=greatest(coalesce((p->>'page')::integer,1),1); result jsonb; begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 if v_status not in ('new','added','dismissed') or v_size not between 1 and 50 or length(q)>120 then raise exception using errcode='22023',message='Invalid page'; end if;
 with rows as (select s.*,ezjobs.board_url(s.provider,s.slug) as url from ezjobs.employer_suggestions s
  where s.status=v_status and (q='' or lower(s.register_name) like '%'||q||'%' or s.slug like '%'||q||'%'))
 select pg_catalog.jsonb_build_object('total',(select count(*) from rows),'page',v_page,'size',v_size,
  'rows',coalesce((select pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x) order by x.fresh desc,x.here desc,x.found_at desc,x.id) from (select * from rows order by fresh desc,here desc,found_at desc,id limit v_size offset (v_page-1)*v_size) x),'[]'::jsonb))
 into result;
 return result;
end $$;

create function public.ezjobs_admin_set_suggestion(p_id bigint,p_status text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_who text; begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 if p_status not in ('new','added','dismissed') then raise exception using errcode='22023',message='Invalid status'; end if;
 select u.email into v_who from auth.users u where u.id=auth.uid();
 update ezjobs.employer_suggestions set status=p_status,decided_at=case when p_status='new' then null else now() end,
  decided_by=case when p_status='new' then null else coalesce(v_who,'admin') end where id=p_id;
 if not found then raise exception using errcode='P0002',message='No such suggestion'; end if;
 return pg_catalog.jsonb_build_object('id',p_id,'status',p_status);
end $$;

create function public.ezjobs_admin_set_probing(p_enabled boolean) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 update ezjobs.sponsor_register_meta set probe_enabled=p_enabled;
 return p_enabled;
end $$;

revoke all on function ezjobs.company_sponsor(text),public.ezjobs_sponsor_meta(),public.ezjobs_sponsor_begin(),public.ezjobs_sponsor_load(integer,jsonb),
 public.ezjobs_sponsor_finish(integer,jsonb),public.ezjobs_sponsor_candidates(text[]),public.ezjobs_sponsor_companies(),public.ezjobs_sponsor_set_matches(jsonb,text[]),
 public.ezjobs_probe_claim(integer),public.ezjobs_probe_record(jsonb) from public,anon,authenticated;
grant execute on function public.ezjobs_sponsor_meta(),public.ezjobs_sponsor_begin(),public.ezjobs_sponsor_load(integer,jsonb),
 public.ezjobs_sponsor_finish(integer,jsonb),public.ezjobs_sponsor_candidates(text[]),public.ezjobs_sponsor_companies(),public.ezjobs_sponsor_set_matches(jsonb,text[]),
 public.ezjobs_probe_claim(integer),public.ezjobs_probe_record(jsonb) to service_role;
revoke all on function public.ezjobs_admin_sponsor_status(),public.ezjobs_admin_sponsors(jsonb),public.ezjobs_admin_sponsor_search(text),
 public.ezjobs_admin_set_sponsor(text,text,bigint),public.ezjobs_admin_suggestions(jsonb),public.ezjobs_admin_set_suggestion(bigint,text),
 public.ezjobs_admin_set_probing(boolean) from public,anon;
grant execute on function public.ezjobs_admin_sponsor_status(),public.ezjobs_admin_sponsors(jsonb),public.ezjobs_admin_sponsor_search(text),
 public.ezjobs_admin_set_sponsor(text,text,bigint),public.ezjobs_admin_suggestions(jsonb),public.ezjobs_admin_set_suggestion(bigint,text),
 public.ezjobs_admin_set_probing(boolean) to authenticated,service_role;
