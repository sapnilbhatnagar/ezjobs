create function public.ezjobs_roles(p_ids text[]) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if coalesce(pg_catalog.cardinality(p_ids),0)>100 then raise exception using errcode='22023',message='Look up at most 100 roles'; end if;
 return coalesce((select pg_catalog.jsonb_agg(ezjobs._job(j.id)) from ezjobs.jobs j where j.id=any(p_ids) and not j.is_illustrative and exists(select 1 from ezjobs.job_offices jo join ezjobs.offices o on o.id=jo.office_id join ezjobs.cities c on c.id=o.city_id join ezjobs.countries co on co.code=c.country_code where jo.job_id=j.id and c.enabled and co.enabled)),'[]'::jsonb);
end $$;
revoke all on function public.ezjobs_roles(text[]) from public;
grant execute on function public.ezjobs_roles(text[]) to anon,authenticated,service_role;
