-- Allow explicit city staging only for existing, enabled boards in public
-- countries. Registration and refreshing a source cannot publish a city.
set lock_timeout = '2s';
do $$
declare
 body text := pg_get_functiondef('ezjobs.queue_reviewed_coverage(jsonb)'::regprocedure);
begin
 if strpos(body,'create_board boolean,locations jsonb')=0 or
    strpos(body,'c.id=p.city and c.enabled and k.enabled')=0 then
   raise exception 'Unexpected coverage registration';
 end if;
 body:=replace(body,'create_board boolean,locations jsonb','create_board boolean,stage boolean,locations jsonb');
 execute replace(body,'c.id=p.city and c.enabled and k.enabled',
   'c.id=p.city and k.enabled and (c.enabled or (r.stage is true and r.create_board is false))');
 body:=pg_get_functiondef('public.ezjobs_claim_sources(integer,text[])'::regprocedure);
 if strpos(body,'''country_code'',co.code))')=0 then raise exception 'Unexpected source locations'; end if;
 execute replace(body,'''country_code'',co.code))','''country_code'',co.code,''enabled'',ct.enabled and co.enabled))');
end $$;

-- A dry run is the default. Re-evaluate the gate on the actual collected
-- rows inside the publication transaction. A remote national assignment or
-- an unknown posting date never supplies evidence for a city's launch.
create function ezjobs.review_market(p_city text, p_publish boolean default false)
returns table(roles bigint,employers bigint,enabled boolean)
language plpgsql security invoker set search_path='' as $$
begin
 if p_publish then
   perform pg_advisory_xact_lock(hashtext('ezjobs.reviewed_coverage'));
   if pg_database_size(current_database())>=450000000 then raise exception 'Expansion paused at 450 MB'; end if;
   perform 1 from ezjobs.cities ct join ezjobs.countries k on k.code=ct.country_code
    where ct.id=p_city and k.enabled for update of ct;
   if not found then raise exception 'Unsupported market'; end if;
 end if;
 select count(distinct j.source_url),count(distinct j.company_id) into roles,employers
 from ezjobs.offices o join ezjobs.job_offices jo on jo.office_id=o.id
 join ezjobs.jobs j on j.id=jo.job_id and j.company_id=o.company_id
 join ezjobs.sources s on s.provider=j.source_provider and s.slug=j.source_board and s.company_id=j.company_id
 where o.city_id=p_city and s.enabled and j.status='open' and not j.is_illustrative
 and j.professional_role and j.source_url like 'https://%' and j.location_scope='city'
 and j.posted_precision<>'unknown' and octet_length(j.description)>=200
 and j.published_at between now()-interval '21 days' and now() and j.fetched_at>=now()-interval '3 days';
 if p_publish then
   if roles<30 or employers<10 then raise exception 'Insufficient verified coverage'; end if;
   update ezjobs.cities ct set enabled=true where ct.id=p_city and not ct.enabled;
 end if;
 select ct.enabled and k.enabled into enabled from ezjobs.cities ct
 join ezjobs.countries k on k.code=ct.country_code where ct.id=p_city;
 return next;
end $$;
revoke all on function ezjobs.review_market(text,boolean) from public,anon,authenticated,service_role;
