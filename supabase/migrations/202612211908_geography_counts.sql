-- Compute both city counts and country-only markets from the same
-- validated roles. Keep the existing query available during recovery.
set lock_timeout='2s';
do $migration$
declare body text; live text;
begin
 select prosrc into live from pg_proc where oid='public.ezjobs_geographies()'::regprocedure;
 if strpos(live,'ezjobs.regional_markets()')=0 or strpos(live,'browse_progress')>0 then raise exception 'Unknown geographies'; end if;
 body:=$fast$
 select case when exists(select from ezjobs.browse_progress where ready) then (
   with eligible as materialized (
     select f.id,f.company_id,f.cities,f.listing_country,f.detailed
     from ezjobs.browse_facts f
     where f.fetched_at>=now()-interval '3 days' and f.published_at<=now()
       and (f.published_at>=now()-interval '21 days' or (
         f.published_at>=now()-interval '45 days' and f.posted_precision='exact'
         and f.fetched_at>=now()-interval '36 hours' and f.detailed
         and (f.provider,f.board) in (select * from ezjobs.confirmed_boards())))
       and not exists(select from ezjobs.sources s where s.provider=f.provider and s.slug=f.board and not s.enabled)
   ), counts as (
     -- Each fact has one entry per distinct city, including multi-office employers.
     select city_id,count(*) roles,count(distinct f.company_id) companies
     from eligible f cross join lateral unnest(f.cities) city_id group by city_id
   ), regional as (
     select k.code,k.name,count(*) roles,count(distinct f.company_id) companies
     from ezjobs.countries k join eligible f on f.listing_country=k.code
     where k.enabled and not exists(select from ezjobs.cities c where c.country_code=k.code and c.enabled)
       and (f.detailed or (select j.source_url like 'https://%' from ezjobs.jobs j where j.id=f.id))
     group by k.code,k.name
   )
   select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'label',c.name,'country',co.name,'country_code',co.code,
     'timezone',c.timezone,'currency',c.currency,'lat',c.lat,'lng',c.lng,'zoom',c.zoom,
     'roles',coalesce(n.roles,0),'companies',coalesce(n.companies,0)) order by coalesce(n.roles,0) desc,c.name),'[]'::jsonb)
     || (select coalesce(jsonb_agg(jsonb_build_object('id','country:'||k.code,'country_code',k.code,
       'label',k.name,'country',k.name,'roles',k.roles,'companies',k.companies) order by k.code),'[]'::jsonb) from regional k)
   from ezjobs.cities c join ezjobs.countries co on co.code=c.country_code
   left join counts n on n.city_id=c.id where c.enabled and co.enabled
 ) else (
$fast$||live||') end';
 execute format('create or replace function public.ezjobs_geographies() returns jsonb
   language sql stable security definer set search_path='''' set statement_timeout=''6s'' as %L',body);
end $migration$;
