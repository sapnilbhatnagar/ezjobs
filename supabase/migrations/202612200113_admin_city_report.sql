-- Read board labels once for the protected city report. Keep the geography
-- object, empty countries and aliases used by the board review workflow.
set lock_timeout = '2s';
create or replace function public.ezjobs_admin_geographies() returns jsonb
language plpgsql stable security definer set search_path='' set statement_timeout='8s' as $$
declare result jsonb;
begin
  if not ezjobs.is_admin() then
    raise exception using errcode='42501', message='Administrator access only';
  end if;
  with linked as materialized (
    select distinct so.source_id, o.city_id
    from ezjobs.source_offices so
    join ezjobs.offices o on o.id=so.office_id
    join ezjobs.sources s on s.id=so.source_id and s.enabled
  ), labels as materialized (
    select s.id as source_id, lower(btrim(coalesce(p->>'place',''))) as label
    from ezjobs.sources s
    cross join lateral jsonb_array_elements(s.board_places) p
    where s.enabled
  ), names as (
    -- Match ezjobs.city_named, including stored lower-case aliases.
    select c.id as city_id, alias.label
    from ezjobs.cities c
    cross join lateral unnest(array_prepend(lower(c.name), c.aliases)) as alias(label)
  ), candidates as (
    select n.city_id, count(distinct l.source_id) as total
    from labels l join names n using(label)
    where not exists (select from linked b where b.city_id=n.city_id and b.source_id=l.source_id)
    group by n.city_id
  ), fresh as (
    select o.city_id, count(distinct j.id) as total
    from ezjobs.offices o
    join ezjobs.job_offices jo on jo.office_id=o.id
    join ezjobs.jobs j on j.id=jo.job_id
    where j.status='open' and not j.is_illustrative and j.professional_role and not j.repeated_listing
      and j.fetched_at >= now()-interval '3 days'
      and j.published_at between now()-interval '21 days' and now()
      and not exists(select from ezjobs.sources s where s.provider=j.source_provider and s.slug=j.source_board and not s.enabled)
    group by o.city_id
  ), locations as (
    select c.country_code, jsonb_agg(jsonb_build_object(
      'id', c.id, 'name', c.name, 'public', c.enabled and k.enabled,
      'lat', c.lat, 'lng', c.lng, 'companies', coalesce(o.total,0), 'boards', coalesce(b.total,0),
      'fresh', coalesce(f.total,0), 'candidates', coalesce(a.total,0)
    ) order by c.name) as cities
    from ezjobs.cities c
    join ezjobs.countries k on k.code=c.country_code
    left join (select city_id, count(distinct company_id) as total from ezjobs.offices group by city_id) o on o.city_id=c.id
    left join (select city_id, count(*) as total from linked group by city_id) b on b.city_id=c.id
    left join candidates a on a.city_id=c.id
    left join fresh f on f.city_id=c.id
    group by c.country_code
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'code', co.code, 'name', co.name, 'public', co.enabled, 'cities', coalesce(l.cities,'[]'::jsonb)
  ) order by co.enabled desc, co.name), '[]'::jsonb)
  into result from ezjobs.countries co left join locations l on l.country_code=co.code;
  return result;
end $$;
