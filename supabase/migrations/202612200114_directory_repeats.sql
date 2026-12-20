-- A saved link to a grouped duplicate still needs its original application.
-- Pass its existing suppression flag to the service-only detail renderer too.
do $$
declare
  body text := pg_get_functiondef('public.ezjobs_job_page(text)'::regprocedure);
  marker constant text := 'j.posted_precision,j.location_scope,j.listing_country,j.location_label,';
begin
  if strpos(body, marker) = 0 or strpos(body, 'not j.repeated_listing or j.id=p_id') = 0 then
    raise exception 'Unexpected job page definition';
  end if;
  execute replace(body, marker, marker || 'j.repeated_listing,');
  if has_function_privilege('anon','public.ezjobs_job_page(text)','execute')
    or has_function_privilege('authenticated','public.ezjobs_job_page(text)','execute')
    or not has_function_privilege('service_role','public.ezjobs_job_page(text)','execute') then
    raise exception 'Unexpected job page grants';
  end if;
end $$;
