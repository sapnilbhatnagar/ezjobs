-- A detail request reads one full job plus at most 24 related summaries.
-- Keep the same publication, verification and location rules as migration 054.
create function public.ezjobs_job_page(p_id text) returns jsonb
language sql stable security definer set search_path='' set statement_timeout='5s' as $$
 with fresh as not materialized (
   select j.id,j.title,j.company_id,c.name,j.team,j.workplace,j.published_at,
          j.posted_precision,j.location_scope,coalesce(octet_length(j.description)>=200,false) substantive
   from ezjobs.jobs j join ezjobs.companies c on c.id=j.company_id
   where j.status='open' and not j.is_illustrative and j.published_at between now()-interval '21 days' and now()
     and j.fetched_at>=now()-interval '3 days' and j.source_url like 'https://%'
     and not exists(select 1 from ezjobs.sources s where s.provider=j.source_provider and s.slug=j.source_board and not s.enabled)
 ), target as materialized (select * from fresh where id=p_id),
 candidates as materialized (
   select * from target union all
   (select f.* from fresh f join target t on t.team=f.team and t.company_id<>f.company_id
    order by f.published_at desc,f.id limit 24)
 ), places as materialized (
   select distinct jo.job_id,ct.id,ct.name as label,co.name as country,ct.country_code
   from candidates f join ezjobs.job_offices jo on jo.job_id=f.id
   join ezjobs.offices o on o.id=jo.office_id join ezjobs.cities ct on ct.id=o.city_id
   join ezjobs.countries co on co.code=ct.country_code where ct.enabled and co.enabled
 )
 select jsonb_build_object(
   'role',public.ezjobs_job(p_id),
   'rows',(select jsonb_agg(to_jsonb(f)||jsonb_build_object('cities',p.ids) order by f.published_at desc,f.id)
           from candidates f join (select job_id,jsonb_agg(id order by id) ids from places group by job_id) p on p.job_id=f.id),
   'cities',(select jsonb_agg(distinct (to_jsonb(p)-'job_id')) from places p)
 ) where exists(select 1 from places where job_id=p_id)
$$;
revoke all on function public.ezjobs_job_page(text) from public,anon,authenticated;
grant execute on function public.ezjobs_job_page(text) to service_role;
