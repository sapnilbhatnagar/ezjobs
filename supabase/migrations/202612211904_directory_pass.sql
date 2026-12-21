-- Build the same bounded Directory parts from one consistent stream.
-- The old cursor re-read jobs and office links for every 12,000 rows.
set lock_timeout='2s';
create or replace function ezjobs.refresh_directory() returns integer
language plpgsql set search_path='' set work_mem='4MB' set enable_nestloop=off as $$
declare
 stamp timestamptz:=now(); cities json; batch json[]:='{}'; item json;
 total integer:=0; i integer:=0; payload_json json;
begin
 if not pg_try_advisory_xact_lock(hashtext('ezjobs.refresh_directory')) then return null; end if;
 if exists(select from ezjobs.bulk_slot where expires>now()) then return null; end if;
 select public.ezjobs_directory_cities() into cities;
 if coalesce(json_array_length(cities),0)=0 then raise exception 'No directory markets'; end if;
 -- Keep one part in memory.
 for item in
   with locations as (
     select jo.job_id,array_agg(distinct o.city_id order by o.city_id) as cities
     from ezjobs.job_offices jo join ezjobs.offices o on o.id=jo.office_id
     join ezjobs.cities ct on ct.id=o.city_id join ezjobs.countries co on co.code=ct.country_code
     where ct.enabled and co.enabled group by jo.job_id
   )
   select case when k.code is not null then
     json_build_array(j.id,j.title,j.company_id,c.name,j.team,j.workplace,j.published_at,j.posted_precision,
       j.location_scope,j.salary_min,j.salary_max,j.currency,j.substantive,
       array[]::text[],j.listing_country,j.location_label)
    else json_build_array(j.id,j.title,j.company_id,c.name,j.team,j.workplace,j.published_at,j.posted_precision,
       j.location_scope,j.salary_min,j.salary_max,j.currency,j.substantive,
       coalesce(l.cities,'{}'::text[])) end
   from (
     -- Discard the advert body before joining and sorting the metadata.
     select j.id,j.title,j.company_id,j.team,j.workplace,j.published_at,j.posted_precision,
       j.location_scope,j.salary_min,j.salary_max,j.currency,j.listing_country,j.location_label,
       coalesce(octet_length(j.description)>=200,false) substantive
     from ezjobs.jobs j
     where j.status='open' and not j.is_illustrative and j.professional_role and not j.repeated_listing
       and j.published_at between stamp-interval '21 days' and stamp
       and j.fetched_at>=stamp-interval '3 days' and j.source_url like 'https://%'
       and not exists(select from ezjobs.sources s where s.provider=j.source_provider and s.slug=j.source_board and not s.enabled)
     offset 0
   ) j join ezjobs.companies c on c.id=j.company_id
   left join ezjobs.countries k on k.code=j.listing_country and k.enabled
   left join locations l on l.job_id=j.id
   order by j.published_at desc,j.id limit 60001
 loop
   total:=total+1;
   if total>60000 then raise exception 'Invalid directory size'; end if;
   batch:=array_append(batch,item);
   if cardinality(batch)=12000 then
     select json_agg(x) into payload_json from unnest(batch) x;
     insert into ezjobs.directory_parts as p(part,payload,checksum) values(i,payload_json,md5(payload_json::text))
     on conflict(part) do update set payload=excluded.payload,checksum=excluded.checksum
       where p.checksum<>excluded.checksum;
     i:=i+1;
     batch:='{}';
   end if;
 end loop;
 if total=0 then raise exception 'Empty directory'; end if;
 if cardinality(batch)>0 then
   select json_agg(x) into payload_json from unnest(batch) x;
   insert into ezjobs.directory_parts as p(part,payload,checksum) values(i,payload_json,md5(payload_json::text))
   on conflict(part) do update set payload=excluded.payload,checksum=excluded.checksum
     where p.checksum<>excluded.checksum;
   i:=i+1;
 end if;
 -- Readers only see parts below the current version's count.
 insert into ezjobs.directory_version(built,parts,cities) values(stamp,i,cities)
 on conflict(singleton) do update set built=excluded.built,parts=excluded.parts,cities=excluded.cities;
 return total;
end $$;

-- Keep the existing cursor and reduce the number of job locks and index
-- lookups per commit. The first 750-row read took 1.05 seconds in production.
do $$
declare body text:=pg_get_functiondef('public.ezjobs_warm_browse(uuid)'::regprocedure);
begin
 if strpos(body,'limit 750 for share')=0 or strpos(body,'n<750')=0 then raise exception 'Unknown warmup'; end if;
 execute replace(replace(body,'limit 750 for share','limit 180 for share'),'n<750','n<180');
end $$;
