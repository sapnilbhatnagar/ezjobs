-- The employer picker only needs geography names, visibility and employer counts.
-- Leave the expensive board-place matching and role totals on the Cities page.
create function public.ezjobs_admin_source_filters() returns jsonb
language plpgsql stable security definer set search_path='' set statement_timeout='4s' as $$
declare result jsonb;
begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 with counts as (
   select city_id, count(distinct company_id) companies from ezjobs.offices group by city_id
 ), places as (
   select c.country_code, jsonb_agg(jsonb_build_object(
     'id',c.id,'name',c.name,'public',c.enabled and co.enabled,
     'companies',coalesce(n.companies,0)) order by c.name) cities
   from ezjobs.cities c join ezjobs.countries co on co.code=c.country_code
   left join counts n on n.city_id=c.id group by c.country_code
 )
 select coalesce(jsonb_agg(jsonb_build_object('code',co.code,'name',co.name,
    'public',co.enabled,'cities',coalesce(p.cities,'[]'::jsonb))
    order by co.enabled desc,co.name),'[]'::jsonb) into result
 from ezjobs.countries co left join places p on p.country_code=co.code;
 return result;
end $$;
revoke all on function public.ezjobs_admin_source_filters() from public,anon;
grant execute on function public.ezjobs_admin_source_filters() to authenticated;
