-- Read only the three fields health needs from the Job List browse facts.
-- Check a single city by ID and any larger set by overlap. If the projection
-- is cold, the shared matcher uses the full catalogue and enabled offices.
-- Health covers all industries worldwide and always stops at 21 days. The
-- jobs table enforces HTTPS, including for roles without a full description.
do $$
declare
 body text := pg_get_functiondef('public.ezjobs_health()'::regprocedure);
 prior text := $old$from ezjobs.jobs j where status='open' and not is_illustrative and j.professional_role and not j.repeated_listing and j.fetched_at>=now()-interval '3 days'
   and j.published_at between now()-interval '21 days' and now()
   and j.source_url like 'https://%'
   and not exists(select from ezjobs.sources s where s.provider=j.source_provider and s.slug=j.source_board and not s.enabled)
   and (j.listing_country in (select code from ezjobs.countries where enabled) or j.id in (select jo.job_id from ezjobs.job_offices jo join ezjobs.offices o on o.id=jo.office_id
     join ezjobs.cities ct on ct.id=o.city_id join ezjobs.countries co on co.code=ct.country_code
     where ct.enabled and co.enabled))$old$;
 revised text := $new$from (
       with enabled_cities as (
         select c.id from ezjobs.cities c join ezjobs.countries k on k.code=c.country_code
         where c.enabled and k.enabled
       )
       select f.company_id,f.published_at,f.posted_precision
       from ezjobs.browse_facts f
       where exists(select from ezjobs.browse_progress where ready)
         and f.fetched_at>=now()-interval '3 days'
         and not exists(select from ezjobs.sources s where s.provider=f.provider and s.slug=f.board and not s.enabled)
         and (f.listing_country in (select code from ezjobs.countries where enabled)
           or case when cardinality(f.cities)=1 then f.cities[1] in (select id from enabled_cities)
                   else f.cities && array(select id from enabled_cities) end)
       union all
       select m.company_id,m.published_at,m.posted_precision
       from ezjobs._matches('{"city":"world","tech_only":false}'::jsonb) m
       where not exists(select from ezjobs.browse_progress where ready)
     ) j
   where j.published_at between now()-interval '21 days' and now()$new$;
begin
 if strpos(body,prior)=0 then raise exception 'Unexpected health eligibility'; end if;
 if not exists(select from pg_constraint where conrelid='ezjobs.jobs'::regclass
   and convalidated and pg_get_constraintdef(oid) like '%source_url ~ ''^https://''%') then
   raise exception 'Expected HTTPS job source constraint';
 end if;
 execute replace(body,prior,revised);
end $$;
