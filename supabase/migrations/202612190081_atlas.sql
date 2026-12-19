-- One public aggregate per distinct coverage set. No job IDs, descriptions,
-- application URLs or personal data. Count multi-office jobs once per scope.
create function public.ezjobs_atlas() returns json
language sql stable security definer set search_path='' set statement_timeout='6s' as $$
with active as materialized (
 select j.id,j.company_id,j.team,j.workplace,j.location_scope='country' as broad
 from ezjobs.jobs j
 where j.status='open' and not j.is_illustrative
 and j.published_at between now()-interval '21 days' and now()
 and j.fetched_at>=now()-interval '3 days' and j.source_url like 'https://%'
 and not exists(select 1 from ezjobs.sources s where s.provider=j.source_provider and s.slug=j.source_board and not s.enabled)
 limit 60001
), markets as materialized (
 select c.id,c.name label,c.country_code,k.name country,c.lat,c.lng
 from ezjobs.cities c join ezjobs.countries k on k.code=c.country_code
 where c.enabled and k.enabled
), links as materialized (
 select a.id,a.company_id,a.team,a.workplace,a.broad,o.city_id,o.id office
 from active a join ezjobs.job_offices jo on jo.job_id=a.id
 join ezjobs.offices o on o.id=jo.office_id and o.company_id=a.company_id
 join markets m on m.id=o.city_id
), coverage as (
 select id,company_id,team,workplace,broad,array_agg(distinct city_id order by city_id) places
 from links group by id,company_id,team,workplace,broad
), buckets as (
 select company_id,team,workplace,broad,places,count(*) n
 from coverage group by company_id,team,workplace,broad,places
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
 'groups',(select json_agg(json_build_array(company_id,team,workplace,broad,places,n)) from buckets)
) end
$$;
revoke all on function public.ezjobs_atlas() from public, anon, authenticated;
grant execute on function public.ezjobs_atlas() to service_role;
