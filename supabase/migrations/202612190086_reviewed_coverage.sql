-- Operator-only batch registration. No browser or HTTP endpoint, no direct
-- role inserts. A reviewed location change invalidates conditional reads so
-- the normal lease worker reconciles the employer's complete feed again.
create function ezjobs.queue_reviewed_coverage(batch jsonb)
returns text[] language plpgsql security invoker set search_path='' as $$
declare
 r record; p record; src ezjobs.sources; portal text; office text; changed boolean;
 queued text[]:='{}'; registered int:=0;
begin
 if jsonb_typeof(batch) is distinct from 'array' or jsonb_array_length(batch) not between 1 and 50
    or octet_length(batch::text)>250000 then raise exception 'Invalid batch'; end if;
 perform pg_advisory_xact_lock(hashtext('ezjobs.reviewed_coverage'));
 if pg_database_size(current_database())>=450000000 then raise exception 'Expansion paused at 450 MB'; end if;
 for r in select * from jsonb_to_recordset(batch) as b(provider text,slug text,company text,name text,create_board boolean,locations jsonb)
 loop
   if r.provider not in ('greenhouse','ashby','lever') or r.slug !~ '^[A-Za-z0-9][A-Za-z0-9_.-]{0,119}$'
      or r.slug ~* 'internal|sandbox|nhs' or r.company !~ '^[a-z0-9-]{1,80}$' or nullif(btrim(r.name),'') is null
      or jsonb_typeof(r.locations) is distinct from 'array' or jsonb_array_length(r.locations) not between 1 and 40
      then raise exception 'Invalid board or locations'; end if;
   select * into src from ezjobs.sources s where s.provider=r.provider and lower(s.slug)=lower(r.slug) for update;
   if not found then
     if r.create_board is not true or exists(select from ezjobs.companies c where lower(c.name)=lower(r.name) or c.id=r.company)
        then raise exception 'Verify company before registration %',r.company; end if;
     portal:=ezjobs.board_url(r.provider,r.slug);
     insert into ezjobs.companies(id,name,website,mark,careers_url)
       values(r.company,r.name,portal,upper(left(r.name,1)),portal);
     insert into ezjobs.sources(id,company_id,provider,slug,provenance,identity_status,next_poll_at)
       values(r.provider||':'||r.slug,r.company,r.provider,r.slug,'Reviewed employer board '||current_date,'curated',now())
       returning * into src;
     registered:=registered+1;
   elsif not src.enabled or src.company_id is distinct from r.company or src.slug is distinct from r.slug
         or src.lease_expires_at>now() then
     raise exception 'Disabled, changed or busy board %',r.slug;
   end if;
   changed:=false;
   for p in select * from jsonb_to_recordset(r.locations) as l(city text,lat float8,lng float8)
   loop
     if not exists(select from ezjobs.cities c join ezjobs.countries k on k.code=c.country_code
          where c.id=p.city and c.enabled and k.enabled and abs(c.lat-p.lat)<0.25 and abs(c.lng-p.lng)<0.25)
       then raise exception 'Unsupported location %',p.city; end if;
     if exists(select from ezjobs.source_offices so join ezjobs.offices o on o.id=so.office_id
          where so.source_id=src.id and o.city_id=p.city) then continue; end if;
     office:=p.city||'-'||r.company;
     insert into ezjobs.offices(id,company_id,city_id,area,lat,lng,location_precision,source_reference)
       select office,r.company,c.id,c.name,p.lat,p.lng,'city',c.name||' city-wide display layout v1; office location unconfirmed'
       from ezjobs.cities c where c.id=p.city
       on conflict(id) do nothing;
     if not exists(select from ezjobs.offices o where o.id=office and o.city_id=p.city and o.company_id=r.company)
       then raise exception 'Office mismatch'; end if;
     insert into ezjobs.source_offices(source_id,office_id) values(src.id,office);
     changed:=true;
   end loop;
   if changed then
     update ezjobs.sources set next_poll_at=now(),feed_hash=null,feed_etag=null where id=src.id;
     queued:=array_append(queued,src.id);
   end if;
 end loop;
 -- Reserve at least a fifth of the nominal scheduler slots for retries.
 if registered>0 and (select sum(86400/extract(epoch from ezjobs.poll_interval(provider,slug)))
    from ezjobs.sources where enabled and not (id=any(queued) and last_ok_at is null))
    +16*registered>5529 then raise exception 'Not enough scheduler capacity'; end if;
 return queued;
end $$;
revoke all on function ezjobs.queue_reviewed_coverage(jsonb) from public,anon,authenticated,service_role;
