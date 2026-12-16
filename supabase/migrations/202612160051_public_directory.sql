-- Low two bits of FNV-1a for ASCII catalogue ids. Rechecked with isOpenRole
-- in the renderer. No anonymous RPC and no private content in the directory.
create function ezjobs.directory_hash(value text) returns integer
language plpgsql immutable strict set search_path='' as $$
declare h integer:=1; i integer;
begin
 for i in 1..length(value) loop
   h:=((h # ascii(substr(value,i,1))) * 3) & 3;
 end loop;
 return h;
end $$;
revoke all on function ezjobs.directory_hash(text) from public,anon,authenticated;

create function public.ezjobs_public_directory() returns jsonb
language sql stable security definer set search_path='' set statement_timeout='6s' as $$
 with open_companies as materialized (
   select id,name from ezjobs.companies where ezjobs.directory_hash('company:'||id)=0
 ), fresh as materialized (
   select j.id,j.title,j.company_id,c.name,j.team,j.workplace,j.published_at,
          j.posted_precision,j.location_scope
   from ezjobs._eligible('{"city":"world"}') e
   join ezjobs.jobs j on j.id=e.id join open_companies c on c.id=j.company_id
   where (ezjobs.directory_hash('role:'||j.id) & 1)=0 and j.source_url like 'https://%'
   order by j.published_at desc,j.id limit 5000
 )
 select coalesce(jsonb_agg(to_jsonb(f)||jsonb_build_object('cities',(
    select jsonb_agg(distinct o.city_id order by o.city_id) from ezjobs.job_offices jo
    join ezjobs.offices o on o.id=jo.office_id join ezjobs.cities ct on ct.id=o.city_id
    join ezjobs.countries co on co.code=ct.country_code where jo.job_id=f.id and ct.enabled and co.enabled
 )) order by f.published_at desc,f.id),'[]'::jsonb) from fresh f
$$;
revoke all on function public.ezjobs_public_directory() from public,anon,authenticated;
grant execute on function public.ezjobs_public_directory() to service_role;
