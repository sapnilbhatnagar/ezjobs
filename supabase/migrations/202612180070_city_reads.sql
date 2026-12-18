-- Count each city's inventory in one grouped pass, retaining empty cities.
create or replace function public.ezjobs_geographies() returns jsonb
language sql stable security definer set search_path='' set statement_timeout='6s' as $$
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',c.id,'label',c.name,'country',co.name,'country_code',co.code,
  'timezone',c.timezone,'currency',c.currency,'lat',c.lat,'lng',c.lng,'zoom',c.zoom,'roles',coalesce(n.roles,0),'companies',coalesce(n.companies,0)) order by coalesce(n.roles,0) desc,c.name),'[]'::jsonb)
 from ezjobs.cities c join ezjobs.countries co on co.code=c.country_code
 left join (select o.city_id,count(distinct j.id) as roles,count(distinct j.company_id) as companies
  from ezjobs.offices o join ezjobs.job_offices jo on jo.office_id=o.id join ezjobs.jobs j on j.id=jo.job_id
  where j.status='open' and not j.is_illustrative and j.fetched_at>=now()-interval '3 days' and j.published_at>=now()-interval '21 days'
   and not exists(select 1 from ezjobs.sources s where s.provider=j.source_provider and s.slug=j.source_board and not s.enabled) group by o.city_id) n on n.city_id=c.id
 where c.enabled and co.enabled
$$;

-- Directory already derives counts from the same timestamped role snapshot.
create function public.ezjobs_directory_cities() returns jsonb
language sql stable security definer set search_path='' set statement_timeout='3s' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'label',c.name,
    'country',co.name,'country_code',co.code) order by c.name),'[]'::jsonb)
 from ezjobs.cities c join ezjobs.countries co on co.code=c.country_code
 where c.enabled and co.enabled
$$;
revoke all on function public.ezjobs_directory_cities() from public,anon,authenticated;
grant execute on function public.ezjobs_directory_cities() to service_role;
