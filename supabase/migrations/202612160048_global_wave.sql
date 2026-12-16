-- Reuse enabled feeds with direct evidence in their unlisted locations. No new pollers.
insert into ezjobs.countries(code,name,enabled) values
 ('CA','Canada',false),('FR','France',false),('SG','Singapore',false),
 ('JP','Japan',false),('AU','Australia',false) on conflict(code) do nothing;
insert into ezjobs.cities(id,country_code,name,timezone,currency,lat,lng,zoom,enabled) values
 ('toronto','CA','Toronto','America/Toronto','CAD',43.6532,-79.3832,13,false),
 ('paris','FR','Paris','Europe/Paris','EUR',48.8566,2.3522,13,false),
 ('singapore','SG','Singapore','Asia/Singapore','SGD',1.294,103.85,13,false),
 ('tokyo','JP','Tokyo','Asia/Tokyo','JPY',35.6812,139.7671,13,false),
 ('sydney','AU','Sydney','Australia/Sydney','AUD',-33.873,151.207,13,false)
on conflict(id) do nothing;

-- Same stable approximate layout as placeInCity. Never replace an existing office.
do $$
declare r record; office text; h bytea; angle float8; radius float8;
begin
 for r in select s.id as source,s.company_id,c.* from ezjobs.sources s cross join ezjobs.cities c
 where c.id in ('toronto','paris','singapore','tokyo','sydney') and s.enabled
 and exists(select 1 from jsonb_array_elements(s.board_places) p where ezjobs.city_named(p->>'place',c))
 loop
  select id into office from ezjobs.offices where city_id=r.id and company_id=r.company_id order by id limit 1;
  if office is null then
   office:=left(r.id||'-'||r.company_id,120);
   h:=sha256(convert_to(office,'UTF8'));
   angle:=('x'||encode(substr(h,1,4),'hex'))::bit(32)::bigint/4294967296.0*2*pi();
   radius:=0.004+('x'||encode(substr(h,5,4),'hex'))::bit(32)::bigint/4294967296.0*0.014;
   insert into ezjobs.offices(id,company_id,city_id,area,lat,lng,location_precision,source_reference)
   values(office,r.company_id,r.id,r.name,r.lat+radius*sin(angle),r.lng+radius*cos(angle)/cos(radians(r.lat)),
          'city',r.name||' city-wide display layout v1; office location unconfirmed');
  end if;
  insert into ezjobs.source_offices(source_id,office_id) values(r.source,office) on conflict do nothing;
  if found then update ezjobs.sources set next_poll_at=now() where id=r.source; end if;
 end loop;
end $$;
