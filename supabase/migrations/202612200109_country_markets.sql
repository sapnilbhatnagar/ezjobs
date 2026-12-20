-- A market can carry employer-provided regions before it has a mapped city.
-- Empty countries stay out of public navigation. Never create a placeholder office.
insert into ezjobs.countries(code,name,enabled) values
 ('NZ','New Zealand',true),('PL','Poland',true),('IT','Italy',true),
 ('SE','Sweden',true),('DK','Denmark',true),('CZ','Czechia',true)
on conflict(code) do nothing;

create function ezjobs.regional_markets() returns table(code text,name text,roles bigint,companies bigint)
language sql stable set search_path='' as $$
 select k.code,k.name,count(*),count(distinct j.company_id)
 from ezjobs.countries k join ezjobs.jobs j on j.listing_country=k.code
 where k.enabled and not exists(select from ezjobs.cities c where c.country_code=k.code and c.enabled)
 and j.status='open' and not j.is_illustrative and j.professional_role and not j.repeated_listing
 and j.published_at between now()-interval '21 days' and now()
 and j.fetched_at>=now()-interval '3 days' and j.source_url like 'https://%'
 and not exists(select from ezjobs.sources s where s.provider=j.source_provider and s.slug=j.source_board and not s.enabled)
 group by k.code,k.name
$$;
revoke all on function ezjobs.regional_markets() from public,anon,authenticated,service_role;

-- Both existing reads keep their grants and city fields. The country scope is
-- a valid search key and can never be a city ID or coordinate pair.
do $$
declare f regprocedure; body text; extra text;
begin
 foreach f in array array['public.ezjobs_geographies()'::regprocedure,'public.ezjobs_directory_cities()'::regprocedure] loop
  body:=pg_get_functiondef(f);
  if strpos(body,'where c.enabled and co.enabled')=0 then raise exception 'Unknown geography query'; end if;
  extra:=case when f='public.ezjobs_geographies()'::regprocedure then ',''roles'',k.roles,''companies'',k.companies' else '' end;
  body:=replace(body,'AS $function$', 'AS $function$ select (');
  body:=replace(body,'where c.enabled and co.enabled','where c.enabled and co.enabled) ||
    (select coalesce(jsonb_agg(jsonb_build_object(''id'',''country:''||k.code,''country_code'',k.code,
      ''label'',k.name,''country'',k.name'||extra||') order by k.code),''[]''::jsonb) from ezjobs.regional_markets() k)');
  execute body;
 end loop;
end $$;
