-- Let the health scan read recent jobs in heap order and build the set of
-- enabled office jobs once. Both IDs are non-null. A second office for the
-- same job must not increase the catalogue count or the 14-day chart.
do $$
declare
 body text := pg_get_functiondef('public.ezjobs_health()'::regprocedure);
 prior text := $old$or exists(select from ezjobs.job_offices jo join ezjobs.offices o on o.id=jo.office_id
     join ezjobs.cities ct on ct.id=o.city_id join ezjobs.countries co on co.code=ct.country_code
     where jo.job_id=j.id and ct.enabled and co.enabled)$old$;
 revised text := $new$or j.id in (select jo.job_id from ezjobs.job_offices jo join ezjobs.offices o on o.id=jo.office_id
     join ezjobs.cities ct on ct.id=o.city_id join ezjobs.countries co on co.code=ct.country_code
     where ct.enabled and co.enabled)$new$;
begin
 if strpos(body,prior)=0 then raise exception 'Unexpected health office predicate'; end if;
 execute replace(body,prior,revised);
end $$;
