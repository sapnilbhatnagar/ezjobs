-- Intelligent search (user request 20 October 2026).
-- 1. Sector tags: most employers have no industry on file, so "banking jobs" had nothing to match.
--    Each company is tagged from the language of its own open postings (average strong-term hits
--    per posting) plus its name. Refreshed daily and on demand; never edited by hand.
-- 2. Structured intent: the client's query interpreter sends role title prefixes and a sector.
--    Roles match job titles only, never descriptions, so "product manager" no longer returns
--    engineers who "work with product managers". Free keywords match titles, companies and
--    places when an intent is present, and whole postings otherwise. Title matches rank first.
create table ezjobs.sector_terms (
 sector text primary key check (sector ~ '^[a-z]{2,20}$'),
 label text not null,
 pattern text not null,
 name_pattern text,
 threshold numeric not null default 3
);
create table ezjobs.company_sectors (
 company_id text not null references ezjobs.companies on delete cascade,
 sector text not null references ezjobs.sector_terms on delete cascade,
 score numeric not null,
 primary key (company_id, sector)
);
create index company_sectors_sector on ezjobs.company_sectors (sector, company_id);
alter table ezjobs.sector_terms enable row level security;
alter table ezjobs.company_sectors enable row level security;
grant all on ezjobs.sector_terms, ezjobs.company_sectors to service_role;

insert into ezjobs.sector_terms (sector, label, pattern, name_pattern, threshold) values
 ('finance', 'Banking and finance', '\m(banking|banks?|fintech|lending|loans?|credit cards?|payments?|financial services|fca|mortgages?|trading|traders?|hedge funds?|asset management|wealth|brokerage|capital markets|quant|quantitative|neobank|merchants?|fx|treasury|insurtech|underwriting)\M', '\m(bank|capital|trading|traders|pay|finance|financial|credit|lend|money|invest|wealth|insurance|securities)', 3),
 ('health', 'Health and life sciences', '\m(health|healthcare|healthtech|clinical|clinicians?|patients?|medical|medicine|biotech|pharma\w*|nhs|hospitals?|therap\w*|diagnos\w*|drug discovery|life sciences)\M', '\m(health|bio|medical|care|pharma|therapeutics)', 3),
 ('ai', 'AI and machine learning', '\m(llms?|large language models?|generative ai|genai|machine learning|artificial intelligence|foundation models?|ai research|frontier models?|agents?|inference|model training)\M', '\m(ai|labs)\M', 3),
 ('climate', 'Climate and energy', '\m(climate|carbon|net zero|decarboni\w*|renewables?|energy|solar|batter(y|ies)|sustainab\w*|emissions|grid|ev charging|electric vehicles?)\M', '\m(energy|carbon|climate|solar|power|green)', 3),
 ('crypto', 'Crypto and web3', '\m(crypto\w*|blockchain|web3|defi|stablecoins?|tokens?|wallets?|on-chain|bitcoin|ethereum|digital assets?)\M', '\m(crypto|chain|coin|block)', 3),
 ('commerce', 'Retail and ecommerce', '\m(e-?commerce|retail|retailers?|shoppers?|marketplaces?|fashion|checkout|merchandis\w*|consumer brands?|dtc|direct to consumer)\M', '\m(shop|store|retail|fashion)', 3),
 ('games', 'Games and entertainment', '\m(games?|gaming|gameplay|players?|studios?|unreal|unity|esports|entertainment|streaming)\M', '\m(games|gaming|studio|play)', 3),
 ('security', 'Cybersecurity', '\m(cyber\w*|security operations|threat\w*|vulnerabilit\w*|soc|siem|penetration testing|identity and access|zero trust|malware|incident response)\M', '\m(security|cyber|secure)', 3),
 ('education', 'Education', '\m(education|edtech|learners?|students?|teachers?|teaching|tutors?|tutoring|curriculum|schools?|universit\w*|courses?|upskilling)\M', '\m(learn|edu|school|academy|tutor)', 3),
 ('mobility', 'Travel and mobility', '\m(travel|travell?ers?|trips?|bookings?|flights?|hotels?|mobility|transport\w*|rail|trains?|automotive|vehicles?|drivers?|logistics|freight|shipping)\M', '\m(travel|trip|rail|car|mobility|transport|logistics|freight)', 3),
 ('food', 'Food and delivery', '\m(food|restaurants?|grocer\w*|meals?|recipes?|delivery|riders?|kitchens?|takeaway)\M', '\m(food|eat|fresh|kitchen|deliver)', 3),
 ('property', 'Property', '\m(property|proptech|real estate|landlords?|tenants?|rentals?|mortgages?|housing|lettings?|estate agents?)\M', '\m(property|homes?|estate|rent)', 3),
 ('legal', 'Legal', '\m(legal|legaltech|lawyers?|law firms?|solicitors?|litigation|contracts?|compliance)\M', '\m(legal|law)', 4),
 ('media', 'Media and marketing', '\m(media|publishing|newsroom|journalis\w*|advertis\w*|agency|creative|campaigns?|brands?|content creators?|influencers?)\M', '\m(media|news|agency|creative)', 4);

create function ezjobs.refresh_company_sectors() returns integer
language plpgsql security definer set search_path='' set statement_timeout='60s' as $$
declare n integer;
begin
 delete from ezjobs.company_sectors;
 insert into ezjobs.company_sectors (company_id, sector, score)
 select c.id, t.sector, round(avg(pg_catalog.regexp_count(lower(j.title || ' ' || j.description), t.pattern))::numeric, 2)
 from ezjobs.companies c
 join ezjobs.jobs j on j.company_id = c.id and j.status = 'open' and not j.is_illustrative
 cross join ezjobs.sector_terms t
 group by c.id, c.name, t.sector, t.threshold, t.name_pattern
 having avg(pg_catalog.regexp_count(lower(j.title || ' ' || j.description), t.pattern)) > t.threshold
  or (t.name_pattern is not null and lower(c.name) ~ t.name_pattern
      and avg(pg_catalog.regexp_count(lower(j.title || ' ' || j.description), t.pattern)) >= 1);
 get diagnostics n = row_count;
 return n;
end $$;
revoke all on function ezjobs.refresh_company_sectors() from public, anon, authenticated;
grant execute on function ezjobs.refresh_company_sectors() to service_role;
select ezjobs.refresh_company_sectors();

do $$ begin
 if exists (select 1 from pg_catalog.pg_extension where extname = 'pg_cron') then
  execute $s$select cron.schedule('ezjobs-sectors', '40 3 * * *', 'select ezjobs.refresh_company_sectors()')$s$;
 end if;
end $$;

-- The searchable sectors, for the client and for validation.
create function public.ezjobs_sectors() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('sector', t.sector, 'label', t.label,
  'companies', (select count(*) from ezjobs.company_sectors cs where cs.sector = t.sector)) order by t.label), '[]'::jsonb)
 from ezjobs.sector_terms t
$$;
grant execute on function public.ezjobs_sectors() to anon, authenticated, service_role;

create or replace function ezjobs._eligible(p_options jsonb)
 returns table(id text, score numeric)
 language plpgsql stable security definer set search_path to ''
as $function$
declare city text:=coalesce(p_options->>'city','london'); query text:=coalesce(p_options->>'query',''); sort text:=coalesce(p_options->>'sort','recent'); west float8:=(p_options->>'west')::float8; south float8:=(p_options->>'south')::float8; east float8:=(p_options->>'east')::float8; north float8:=(p_options->>'north')::float8;
 roles text[]:='{}'; want_sector text:=nullif(p_options->>'sector',''); intent boolean; tsq tsquery;
begin
 if pg_catalog.jsonb_typeof(p_options)<>'object' or pg_catalog.octet_length(p_options::text)>2500 or length(query)>160 or length(city)>80 or sort not in ('recent','salary') then raise exception using errcode='22023',message='Invalid search options'; end if;
 if num_nonnulls(west,south,east,north) not in (0,4) or (west is not null and (west not between -180 and 180 or east not between -180 and 180 or south not between -85 and 85 or north not between -85 and 85 or south>north)) then raise exception using errcode='22023',message='Invalid map bounds'; end if;
 if p_options ? 'roles' then
  if pg_catalog.jsonb_typeof(p_options->'roles')<>'array' or pg_catalog.jsonb_array_length(p_options->'roles')>16 then raise exception using errcode='22023',message='Invalid roles'; end if;
  select coalesce(array_agg(lower(r)),'{}') into roles from pg_catalog.jsonb_array_elements_text(p_options->'roles') r;
  if exists(select 1 from pg_catalog.unnest(roles) r where r !~ '^[a-z0-9][a-z0-9 &-]{0,40}$') then raise exception using errcode='22023',message='Invalid roles'; end if;
 end if;
 if want_sector is not null and not exists(select 1 from ezjobs.sector_terms t where t.sector=want_sector) then raise exception using errcode='22023',message='Invalid sector'; end if;
 intent := cardinality(roles)>0 or want_sector is not null;
 if query<>'' then tsq := pg_catalog.websearch_to_tsquery('english'::regconfig,query); end if;
 return query select j.id,
  case when sort='salary' then coalesce(j.salary_min,-1)::numeric
   else extract(epoch from j.published_at)::numeric
    + case when query<>'' and pg_catalog.to_tsvector('english'::regconfig, j.title) @@ tsq then 10000000000 else 0 end
  end
 from ezjobs.jobs j
 where j.status='open' and not j.is_illustrative and j.fetched_at>=now()-interval '3 days'
 and (nullif(p_options->>'company','') is null or j.company_id=p_options->>'company')
 and (cardinality(roles)=0 or exists(select 1 from pg_catalog.unnest(roles) r where j.title ~* ('\m' || r)))
 and (want_sector is null or exists(select 1 from ezjobs.company_sectors cs where cs.company_id=j.company_id and cs.sector=want_sector))
 and (query='' or (case when intent then pg_catalog.to_tsvector('english'::regconfig, j.search_text || ' ' || j.team) @@ tsq else j.search_document @@ tsq end))
 and (nullif(p_options->>'team','') is null or j.team=p_options->>'team')
 and (nullif(p_options->>'workplace','') is null or j.workplace=p_options->>'workplace')
 and (nullif(p_options->>'min_salary','') is null or j.salary_min>=(p_options->>'min_salary')::integer)
 and (not coalesce((p_options->>'senior_only')::boolean,false) or j.seniority='Senior')
 and (not coalesce((p_options->>'posted_week')::boolean,false) or (j.posted_precision<>'unknown' and j.published_at>=now()-interval '7 days'))
 and (nullif(p_options->>'stage','') is null or exists(select 1 from ezjobs.companies c where c.id=j.company_id and c.stage=p_options->>'stage'))
 and not exists(select 1 from ezjobs.sources s where s.provider=j.source_provider and s.slug=j.source_board and not s.enabled)
 and exists(select 1 from ezjobs.job_offices jo join ezjobs.offices o on o.id=jo.office_id join ezjobs.cities c on c.id=o.city_id join ezjobs.countries co on co.code=c.country_code where jo.job_id=j.id and (not coalesce((p_options->>'located_only')::boolean,false) or o.location_precision<>'city') and c.id=city and c.enabled and co.enabled and (west is null or case when west<=east then o.coordinates<@pg_catalog.box(pg_catalog.point(west,south),pg_catalog.point(east,north)) else o.coordinates<@pg_catalog.box(pg_catalog.point(west,south),pg_catalog.point(180,north)) or o.coordinates<@pg_catalog.box(pg_catalog.point(-180,south),pg_catalog.point(east,north)) end));
end $function$;
