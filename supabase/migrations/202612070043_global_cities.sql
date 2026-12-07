-- Global expansion, stage 1 (7 December 2026). EzJobs is a global job search: the founder chose
-- nine countries (the United Kingdom, Ireland, Germany, the Netherlands, Spain, Portugal, Croatia,
-- the United States and India). This adds every city the prototype measured on public job boards,
-- hidden (enabled=false) until an administrator has read its boards (Admin > Cities, "Read N boards
-- hiring here", which now also finds boards that use another name for the city) and makes it
-- public.
-- Nothing here changes what visitors see.

-- 1. The countries, hidden until one of their cities goes public.
insert into ezjobs.countries(code,name,enabled) values
 ('IE','Ireland',false),('US','United States',false),('DE','Germany',false),('NL','Netherlands',false),
 ('ES','Spain',false),('PT','Portugal',false),('HR','Croatia',false),('IN','India',false)
on conflict(code) do nothing;

-- 2. Other names listings use for a city ("bangalore" for Bengaluru), lower case. The collector
--    reads the same names from server/cityAliases.ts; cityAliases.test.ts keeps them in step.
alter table ezjobs.cities add column if not exists aliases text[] not null default '{}'
 check (cardinality(aliases)<=20);

insert into ezjobs.cities(id,country_code,name,timezone,currency,lat,lng,zoom,enabled,aliases) values
 ('new-york','US','New York','America/New_York','USD',40.7411,-73.9897,13,false,array['new york city','nyc','manhattan','brooklyn']::text[]),
 ('san-francisco','US','San Francisco','America/Los_Angeles','USD',37.7875,-122.399,13,false,array['bay area','sf bay area','palo alto','menlo park','mountain view','sunnyvale','san mateo','redwood city','oakland']::text[]),
 ('seattle','US','Seattle','America/Los_Angeles','USD',47.6097,-122.3331,13,false,array[]::text[]),
 ('boston','US','Boston','America/New_York','USD',42.3503,-71.081,13,false,array[]::text[]),
 ('austin','US','Austin','America/Chicago','USD',30.2729,-97.7444,13,false,array[]::text[]),
 ('chicago','US','Chicago','America/Chicago','USD',41.8837,-87.648,13,false,array[]::text[]),
 ('los-angeles','US','Los Angeles','America/Los_Angeles','USD',34.048,-118.255,13,false,array['santa monica','culver city']::text[]),
 ('denver','US','Denver','America/Denver','USD',39.748,-104.995,13,false,array[]::text[]),
 ('washington-dc','US','Washington, DC','America/New_York','USD',38.903,-77.036,13,false,array['washington dc','washington d.c.','district of columbia']::text[]),
 ('bengaluru','IN','Bengaluru','Asia/Kolkata','INR',12.975,77.605,13,false,array['bangalore']::text[]),
 ('mumbai','IN','Mumbai','Asia/Kolkata','INR',19.066,72.865,13,false,array['bombay']::text[]),
 ('delhi-ncr','IN','Delhi NCR','Asia/Kolkata','INR',28.495,77.0895,13,false,array['delhi','new delhi','gurugram','gurgaon','noida']::text[]),
 ('hyderabad','IN','Hyderabad','Asia/Kolkata','INR',17.4474,78.3762,13,false,array[]::text[]),
 ('pune','IN','Pune','Asia/Kolkata','INR',18.5204,73.8567,13,false,array[]::text[]),
 ('chennai','IN','Chennai','Asia/Kolkata','INR',13.05,80.24,13,false,array[]::text[]),
 ('dublin','IE','Dublin','Europe/Dublin','EUR',53.342,-6.25,13,false,array[]::text[]),
 ('berlin','DE','Berlin','Europe/Berlin','EUR',52.52,13.405,13,false,array[]::text[]),
 ('munich','DE','Munich','Europe/Berlin','EUR',48.14,11.565,13,false,array['münchen','muenchen']::text[]),
 ('amsterdam','NL','Amsterdam','Europe/Amsterdam','EUR',52.36,4.89,13,false,array[]::text[]),
 ('madrid','ES','Madrid','Europe/Madrid','EUR',40.43,-3.69,13,false,array[]::text[]),
 ('barcelona','ES','Barcelona','Europe/Madrid','EUR',41.397,2.165,13,false,array[]::text[]),
 ('hamburg','DE','Hamburg','Europe/Berlin','EUR',53.552,9.99,13,false,array[]::text[]),
 ('porto','PT','Porto','Europe/Lisbon','EUR',41.155,-8.625,13,false,array['oporto']::text[]),
 ('zagreb','HR','Zagreb','Europe/Zagreb','EUR',45.807,15.975,13,false,array[]::text[]),
 ('split','HR','Split','Europe/Zagreb','EUR',43.509,16.44,13,false,array[]::text[]),
 ('lisbon','PT','Lisbon','Europe/Lisbon','EUR',38.725,-9.145,13,false,array['lisboa']::text[]),
 ('edinburgh','GB','Edinburgh','Europe/London','GBP',55.953,-3.19,13,false,array[]::text[]),
 ('glasgow','GB','Glasgow','Europe/London','GBP',55.861,-4.251,13,false,array[]::text[]),
 ('bristol','GB','Bristol','Europe/London','GBP',51.455,-2.588,13,false,array[]::text[]),
 ('birmingham','GB','Birmingham','Europe/London','GBP',52.48,-1.9,13,false,array[]::text[]),
 ('cambridge','GB','Cambridge','Europe/London','GBP',52.205,0.12,13,false,array[]::text[]),
 ('oxford','GB','Oxford','Europe/London','GBP',51.752,-1.258,13,false,array[]::text[]),
 ('leeds','GB','Leeds','Europe/London','GBP',53.797,-1.547,13,false,array[]::text[]),
 ('belfast','GB','Belfast','Europe/London','GBP',54.597,-5.93,13,false,array[]::text[]),
 ('reading','GB','Reading','Europe/London','GBP',51.455,-0.97,13,false,array[]::text[]),
 ('milton-keynes','GB','Milton Keynes','Europe/London','GBP',52.04,-0.76,13,false,array[]::text[]),
 ('brighton','GB','Brighton','Europe/London','GBP',50.823,-0.137,13,false,array[]::text[]),
 ('liverpool','GB','Liverpool','Europe/London','GBP',53.405,-2.98,13,false,array[]::text[]),
 ('sheffield','GB','Sheffield','Europe/London','GBP',53.381,-1.47,13,false,array[]::text[]),
 ('nottingham','GB','Nottingham','Europe/London','GBP',52.954,-1.158,13,false,array[]::text[]),
 ('cardiff','GB','Cardiff','Europe/London','GBP',51.481,-3.18,13,false,array[]::text[]),
 ('cork','IE','Cork','Europe/Dublin','EUR',51.898,-8.475,13,false,array[]::text[]),
 ('galway','IE','Galway','Europe/Dublin','EUR',53.27,-9.057,13,false,array[]::text[]),
 ('limerick','IE','Limerick','Europe/Dublin','EUR',52.664,-8.623,13,false,array[]::text[]),
 ('frankfurt','DE','Frankfurt','Europe/Berlin','EUR',50.11,8.68,13,false,array[]::text[]),
 ('cologne','DE','Cologne','Europe/Berlin','EUR',50.937,6.96,13,false,array['köln','koeln']::text[]),
 ('dusseldorf','DE','Düsseldorf','Europe/Berlin','EUR',51.227,6.774,13,false,array['dusseldorf','duesseldorf']::text[]),
 ('stuttgart','DE','Stuttgart','Europe/Berlin','EUR',48.776,9.18,13,false,array[]::text[]),
 ('leipzig','DE','Leipzig','Europe/Berlin','EUR',51.34,12.375,13,false,array[]::text[]),
 ('karlsruhe','DE','Karlsruhe','Europe/Berlin','EUR',49.007,8.404,13,false,array[]::text[]),
 ('dresden','DE','Dresden','Europe/Berlin','EUR',51.05,13.738,13,false,array[]::text[]),
 ('nuremberg','DE','Nuremberg','Europe/Berlin','EUR',49.452,11.077,13,false,array['nürnberg','nuernberg']::text[]),
 ('rotterdam','NL','Rotterdam','Europe/Amsterdam','EUR',51.922,4.48,13,false,array[]::text[]),
 ('utrecht','NL','Utrecht','Europe/Amsterdam','EUR',52.09,5.12,13,false,array[]::text[]),
 ('eindhoven','NL','Eindhoven','Europe/Amsterdam','EUR',51.441,5.478,13,false,array[]::text[]),
 ('the-hague','NL','The Hague','Europe/Amsterdam','EUR',52.07,4.3,13,false,array['den haag']::text[]),
 ('valencia','ES','Valencia','Europe/Madrid','EUR',39.47,-0.376,13,false,array[]::text[]),
 ('malaga','ES','Málaga','Europe/Madrid','EUR',36.72,-4.42,13,false,array['malaga']::text[]),
 ('seville','ES','Seville','Europe/Madrid','EUR',37.389,-5.984,13,false,array['sevilla']::text[]),
 ('bilbao','ES','Bilbao','Europe/Madrid','EUR',43.263,-2.935,13,false,array[]::text[]),
 ('braga','PT','Braga','Europe/Lisbon','EUR',41.545,-8.426,13,false,array[]::text[]),
 ('coimbra','PT','Coimbra','Europe/Lisbon','EUR',40.205,-8.42,13,false,array[]::text[]),
 ('rijeka','HR','Rijeka','Europe/Zagreb','EUR',45.327,14.442,13,false,array[]::text[]),
 ('osijek','HR','Osijek','Europe/Zagreb','EUR',45.555,18.695,13,false,array[]::text[]),
 ('atlanta','US','Atlanta','America/New_York','USD',33.763,-84.39,13,false,array[]::text[]),
 ('miami','US','Miami','America/New_York','USD',25.774,-80.19,13,false,array['fort lauderdale']::text[]),
 ('dallas','US','Dallas','America/Chicago','USD',32.78,-96.8,13,false,array['fort worth','plano']::text[]),
 ('houston','US','Houston','America/Chicago','USD',29.76,-95.37,13,false,array[]::text[]),
 ('philadelphia','US','Philadelphia','America/New_York','USD',39.952,-75.165,13,false,array[]::text[]),
 ('san-diego','US','San Diego','America/Los_Angeles','USD',32.715,-117.16,13,false,array[]::text[]),
 ('phoenix','US','Phoenix','America/Phoenix','USD',33.448,-112.074,13,false,array['scottsdale','tempe']::text[]),
 ('minneapolis','US','Minneapolis','America/Chicago','USD',44.978,-93.265,13,false,array['st. paul','saint paul']::text[]),
 ('salt-lake-city','US','Salt Lake City','America/Denver','USD',40.76,-111.89,13,false,array['lehi']::text[]),
 ('raleigh','US','Raleigh','America/New_York','USD',35.85,-78.75,13,false,array['research triangle park','durham, nc']::text[]),
 ('nashville','US','Nashville','America/Chicago','USD',36.162,-86.781,13,false,array[]::text[]),
 ('pittsburgh','US','Pittsburgh','America/New_York','USD',40.44,-79.996,13,false,array[]::text[]),
 ('portland','US','Portland','America/Los_Angeles','USD',45.52,-122.68,13,false,array[]::text[]),
 ('ahmedabad','IN','Ahmedabad','Asia/Kolkata','INR',23.022,72.571,13,false,array[]::text[]),
 ('kolkata','IN','Kolkata','Asia/Kolkata','INR',22.572,88.364,13,false,array['calcutta']::text[]),
 ('kochi','IN','Kochi','Asia/Kolkata','INR',9.98,76.28,13,false,array['cochin']::text[]),
 ('jaipur','IN','Jaipur','Asia/Kolkata','INR',26.912,75.787,13,false,array[]::text[]),
 ('chandigarh','IN','Chandigarh','Asia/Kolkata','INR',30.733,76.779,13,false,array['mohali']::text[]),
 ('coimbatore','IN','Coimbatore','Asia/Kolkata','INR',11.017,76.956,13,false,array[]::text[])
on conflict(id) do nothing;

-- A board names the city by its name or one of its other names.
create or replace function ezjobs.city_named(p_place text,p_city ezjobs.cities) returns boolean
language sql immutable set search_path='' as $$
 select lower(btrim(coalesce(p_place,''))) = any(pg_catalog.array_prepend(lower(p_city.name),p_city.aliases))
$$;

-- 3. Administrators: every city with its counts; candidates now include boards that use another name.
create or replace function public.ezjobs_admin_geographies() returns jsonb
language plpgsql stable security definer set search_path='' set statement_timeout='8s' as $$
declare result jsonb; begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('code',co.code,'name',co.name,'public',co.enabled,
  'cities',(select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',ct.id,'name',ct.name,'public',ct.enabled and co.enabled,'lat',ct.lat,'lng',ct.lng,
     'companies',(select count(distinct o.company_id) from ezjobs.offices o where o.city_id=ct.id),
     'boards',(select count(distinct so.source_id) from ezjobs.source_offices so join ezjobs.offices o on o.id=so.office_id join ezjobs.sources s on s.id=so.source_id where o.city_id=ct.id and s.enabled),
     'fresh',(select count(distinct j.id) from ezjobs.offices o join ezjobs.job_offices jo on jo.office_id=o.id join ezjobs.jobs j on j.id=jo.job_id
       where o.city_id=ct.id and j.status='open' and not j.is_illustrative and j.published_at>=now()-interval '21 days'),
     'candidates',(select count(*) from ezjobs.sources s where s.enabled
       and exists(select 1 from pg_catalog.jsonb_array_elements(coalesce(s.board_places,'[]'::jsonb)) p where ezjobs.city_named(p->>'place',ct))
       and not exists(select 1 from ezjobs.source_offices so join ezjobs.offices o on o.id=so.office_id where so.source_id=s.id and o.city_id=ct.id))
    ) order by ct.name),'[]'::jsonb)
   from ezjobs.cities ct where ct.country_code=co.code)) order by co.enabled desc,co.name),'[]'::jsonb)
 into result from ezjobs.countries co;
 return result;
end $$;

create or replace function public.ezjobs_admin_city_candidates(p_city text) returns jsonb
language plpgsql stable security definer set search_path='' set statement_timeout='8s' as $$
declare c ezjobs.cities; result jsonb; begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 select * into c from ezjobs.cities where id=p_city;
 if c.id is null then raise exception using errcode='P0002',message='No such city'; end if;
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('source',x.id,'company_id',x.company_id,'name',x.name,'roles',x.roles) order by x.roles desc,x.id),'[]'::jsonb) into result
 from (select s.id,s.company_id,co.name,
   (select sum((p->>'count')::integer) from pg_catalog.jsonb_array_elements(coalesce(s.board_places,'[]'::jsonb)) p where ezjobs.city_named(p->>'place',c)) as roles
  from ezjobs.sources s join ezjobs.companies co on co.id=s.company_id
  where s.enabled and exists(select 1 from pg_catalog.jsonb_array_elements(coalesce(s.board_places,'[]'::jsonb)) p where ezjobs.city_named(p->>'place',c))
   and not exists(select 1 from ezjobs.source_offices so join ezjobs.offices o on o.id=so.office_id where so.source_id=s.id and o.city_id=c.id)
  order by 4 desc,1 limit 60) x;
 return result;
end $$;

revoke all on function ezjobs.city_named(text,ezjobs.cities) from public,anon;
