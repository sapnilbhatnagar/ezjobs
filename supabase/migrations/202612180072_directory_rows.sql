-- Apply location filtering once per batch. Empty cities advance the
-- service-only cursor and are discarded by directory() before publication.
-- Return bounded metadata only. The server rechecks the current role and
-- applies application entitlements independently for every detail view.
create or replace function public.ezjobs_directory_rows(p_asof timestamptz,p_before timestamptz,p_after text) returns json
language sql stable security definer set search_path='' set statement_timeout='6s' as $$
 with fresh as materialized (
   select j.id,j.title,j.company_id,c.name,j.team,j.workplace,j.published_at,
          j.posted_precision,j.location_scope,j.salary_min,j.salary_max,j.currency,
          coalesce(octet_length(j.description)>=200,false) as substantive
   from ezjobs.jobs j
   join ezjobs.companies c on c.id=j.company_id
   where j.status='open' and not j.is_illustrative and j.published_at>=p_asof-interval '21 days'
   and not exists(select 1 from ezjobs.sources s where s.provider=j.source_provider and s.slug=j.source_board and not s.enabled)
   and j.source_url like 'https://%' and j.published_at<=p_asof and p_asof<=now()+interval '1 minute'
   and p_asof>=now()-interval '2 minutes'
   and j.fetched_at>=p_asof-interval '3 days'
   and (p_before is null or j.published_at<p_before or (j.published_at=p_before and j.id>p_after))
   order by j.published_at desc,j.id limit 8000
 ), locations as (
   select jo.job_id,jsonb_agg(distinct o.city_id order by o.city_id) as cities
   from fresh f join ezjobs.job_offices jo on jo.job_id=f.id
   join ezjobs.offices o on o.id=jo.office_id join ezjobs.cities ct on ct.id=o.city_id
   join ezjobs.countries co on co.code=ct.country_code
   where ct.enabled and co.enabled group by jo.job_id
 )
 -- Tuple order is shared with DirectoryRow in api/discovery.ts.
 select coalesce(json_agg(json_build_array(f.id,f.title,f.company_id,f.name,
   f.team,f.workplace,f.published_at,f.posted_precision,f.location_scope,
   f.salary_min,f.salary_max,f.currency,f.substantive,coalesce(l.cities,'[]'::jsonb))
   order by f.published_at desc,f.id),'[]'::json)
 from fresh f left join locations l on l.job_id=f.id
$$;
revoke all on function public.ezjobs_directory_rows(timestamptz,timestamptz,text) from public, anon, authenticated;
grant execute on function public.ezjobs_directory_rows(timestamptz,timestamptz,text) to service_role;
