-- Repeatable intake for boards that passed the automated review in server/intake.ts.
-- Operator only. The collector still reads every board and enforces the same role rules.
set lock_timeout='4s';

alter table ezjobs.jobs drop constraint jobs_source_provider_check,
 add constraint jobs_source_provider_check check (source_provider in
  ('greenhouse','lever','ashby','workable','smartrecruiters','workday','recruitee','breezy','teamtailor','bamboohr','personio')) not valid;
alter table ezjobs.jobs validate constraint jobs_source_provider_check;

do $$
declare body text:=pg_get_functiondef('ezjobs.board_url(text,text)'::regprocedure);
 anchor text:=$a$when 'bamboohr' then$a$;
begin
 if strpos(body,anchor)=0 or strpos(body,'personio')>0 then raise exception 'Unknown board address rules'; end if;
 execute replace(body,anchor,$b$when 'personio' then 'https://'||case when p_slug like 'com/%'
   then substr(p_slug,5)||'.jobs.personio.com' else p_slug||'.jobs.personio.de' end||'/'
  when 'bamboohr' then$b$);
end $$;

-- Europe beyond the existing markets. A country with no current roles stays out of navigation.
insert into ezjobs.countries(code,name,enabled) values
 ('BE','Belgium',true),('AT','Austria',true),('CH','Switzerland',true),('NO','Norway',true),('FI','Finland',true),
 ('EE','Estonia',true),('LT','Lithuania',true),('LV','Latvia',true),('RO','Romania',true),('HU','Hungary',true),
 ('GR','Greece',true),('LU','Luxembourg',true),('BG','Bulgaria',true),('SK','Slovakia',true),('SI','Slovenia',true),
 ('CY','Cyprus',true),('MT','Malta',true)
on conflict(code) do nothing;

create function ezjobs.name_key(p text) returns text language sql immutable strict set search_path='' as
$$ select pg_catalog.regexp_replace(pg_catalog.lower(p),'[^[:alnum:]]','','g') $$;

-- One call registers new employers or extends the places an existing board covers. Each board
-- succeeds or is skipped on its own, with the reason, so one conflict never blocks a batch.
create function ezjobs.intake_boards(batch jsonb) returns jsonb
language plpgsql set search_path='' as $fn$
declare
 r record; p record; src ezjobs.sources; portal text; office text; why text;
 added text[]:='{}'; extended text[]:='{}'; skipped jsonb:='[]'; labels jsonb; load numeric; fresh boolean; changed boolean;
begin
 if jsonb_typeof(batch) is distinct from 'array' or jsonb_array_length(batch) not between 1 and 200
    or octet_length(batch::text)>1500000 then raise exception 'Invalid batch'; end if;
 perform pg_advisory_xact_lock(hashtext('ezjobs.reviewed_coverage'));
 if pg_database_size(current_database())>=450000000 then raise exception 'Expansion paused at 450 MB'; end if;
 select coalesce(sum(86400/extract(epoch from ezjobs.poll_interval(provider,slug))),0) into load
   from ezjobs.sources where enabled;
 for r in select * from jsonb_to_recordset(batch) as b(provider text,slug text,company text,name text,locations jsonb,regions jsonb)
 loop
   why:=null;
   if r.slug is null or r.slug ~* 'internal|sandbox|nhs' or not coalesce(case r.provider
     when 'greenhouse' then r.slug ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$'
     when 'lever' then r.slug ~ '^(eu/)?[A-Za-z0-9][A-Za-z0-9_-]{0,119}$'
     when 'ashby' then length(r.slug)<=120 and r.slug ~ '^[A-Za-z0-9][A-Za-z0-9_-]*([.][A-Za-z0-9_-]+)*$'
     when 'workable' then r.slug ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$'
     when 'recruitee' then r.slug ~ '^[a-z0-9][a-z0-9-]{0,62}$'
     when 'teamtailor' then r.slug ~ '^[a-z0-9][a-z0-9-]{0,62}$'
     when 'personio' then r.slug ~ '^(com/)?[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$' end,false)
     or coalesce(jsonb_typeof(r.locations),'null')<>'array' or jsonb_array_length(r.locations)>40
     or coalesce(jsonb_typeof(r.regions),'null')<>'object' or octet_length(r.regions::text)>30000
     or (r.locations='[]' and r.regions='{}')
     then why:='invalid board';
   elsif exists(select from jsonb_each_text(r.regions) e where length(btrim(e.key)) not between 1 and 500
        or not exists(select from ezjobs.countries k where k.code=e.value and k.enabled)) then why:='country not open';
   elsif exists(select from jsonb_to_recordset(r.locations) as l(city text,lat float8,lng float8)
        where not exists(select from ezjobs.cities c join ezjobs.countries k on k.code=c.country_code
          where c.id=l.city and c.enabled and k.enabled and abs(c.lat-l.lat)<0.25 and abs(c.lng-l.lng)<0.25)) then why:='city not open';
   end if;
   if why is null then
     select * into src from ezjobs.sources s where s.provider=r.provider and lower(s.slug)=lower(r.slug) for update;
     fresh:=not found; changed:=false;
     if fresh then
       if r.company !~ '^[a-z0-9-]{2,80}$' or nullif(btrim(r.name),'') is null or length(r.name)>120 or r.name ~* '\ynhs\y' then why:='invalid employer';
       elsif exists(select from ezjobs.companies c where c.id=r.company or ezjobs.name_key(c.name)=ezjobs.name_key(r.name)) then why:='employer already listed';
       elsif load+6>9216 then why:='no polling capacity';
       end if;
     elsif not src.enabled then why:='board switched off';
     elsif src.lease_expires_at>now() then why:='being read now';
     end if;
   end if;
   if why is not null then
     skipped:=skipped||jsonb_build_object('board',r.provider||':'||r.slug,'reason',why);
     continue;
   end if;
   if fresh then
     portal:=ezjobs.board_url(r.provider,r.slug);
     insert into ezjobs.companies(id,name,website,mark,careers_url) values(r.company,btrim(r.name),portal,upper(left(btrim(r.name),1)),portal);
     insert into ezjobs.sources(id,company_id,provider,slug,provenance,identity_status,next_poll_at,reviewed_regions)
       values(r.provider||':'||r.slug,r.company,r.provider,r.slug,'Automated board review '||current_date,'curated',now(),r.regions)
       returning * into src;
     load:=load+6;
   else
     -- An earlier reviewed label always wins over a newly resolved one.
     labels:=r.regions||src.reviewed_regions;
     if octet_length(labels::text)>30000 then
       skipped:=skipped||jsonb_build_object('board',src.id,'reason','too many places');
       continue;
     end if;
   end if;
   for p in select * from jsonb_to_recordset(r.locations) as l(city text,lat float8,lng float8)
     where not exists(select from ezjobs.source_offices so join ezjobs.offices o on o.id=so.office_id where so.source_id=src.id and o.city_id=l.city)
   loop
     office:=p.city||'-'||src.company_id;
     insert into ezjobs.offices(id,company_id,city_id,area,lat,lng,location_precision,source_reference)
       select office,src.company_id,c.id,c.name,p.lat,p.lng,'city',c.name||' city-wide display layout v1; office location unconfirmed'
       from ezjobs.cities c where c.id=p.city
       on conflict(id) do nothing;
     if not exists(select from ezjobs.offices o where o.id=office and o.city_id=p.city and o.company_id=src.company_id) then
       raise exception 'Office mismatch %',src.id; end if;
     insert into ezjobs.source_offices(source_id,office_id) values(src.id,office);
     changed:=true;
   end loop;
   if fresh then added:=array_append(added,src.id);
   elsif changed or labels is distinct from src.reviewed_regions then
     update ezjobs.sources set reviewed_regions=labels,next_poll_at=now(),feed_hash=null,feed_etag=null where id=src.id;
     extended:=array_append(extended,src.id);
   end if;
 end loop;
 return jsonb_build_object('added',to_jsonb(added),'extended',to_jsonb(extended),'skipped',skipped,
   'polls_per_day',round(load),'bytes',pg_database_size(current_database()));
end $fn$;
revoke all on function ezjobs.intake_boards(jsonb) from public,anon,authenticated,service_role;
revoke all on function ezjobs.name_key(text) from public,anon,authenticated,service_role;

-- A full database turns read only and would stop accounts and payments. Well before that point the
-- collector keeps confirming and closing the roles it has, and leaves new ones for a later read.
do $$
declare body text:=pg_get_functiondef('public.ezjobs_reconcile_source(text,uuid,jsonb,integer,timestamptz,uuid,text,integer,jsonb)'::regprocedure);
 anchor text:=$a$ if n=0 and (s.open_count>0 or$a$;
begin
 if strpos(body,anchor)=0 or strpos(body,'storage reserve')>0 then raise exception 'Unknown reconcile'; end if;
 execute replace(body,anchor,$b$ -- Protect the storage reserve.
 if pg_database_size(current_database())>=470000000 and exists(select from pg_catalog.jsonb_array_elements(p_jobs) j
      where not exists(select from ezjobs.jobs e where e.id=j->>'id')) then
   select coalesce(jsonb_agg(rowdata order by ord),'[]'::jsonb),coalesce(array_agg(rowdata->>'id'),'{}'::text[])
     into p_jobs,ids from pg_catalog.jsonb_array_elements(p_jobs) with ordinality as feed(rowdata,ord)
     where exists(select from ezjobs.jobs e where e.id=rowdata->>'id');
   n:=pg_catalog.cardinality(ids);
   p_feed_hash:=null;
 end if;
$b$||anchor);
end $$;

-- Twice the boards on a calmer cadence. Most boards change a few times a week and an unchanged
-- read is a 304. Boards with new roles are still read several times a day.
create or replace function ezjobs.poll_interval(p_provider text,p_slug text) returns interval
language sql security definer set search_path='' as $$
 select case
  when exists(select 1 from ezjobs.sources where provider=p_provider and slug=p_slug and board_total>=400) then interval '8 hours'
  when newest>=now()-interval '1 day' then interval '4 hours'
  when newest>=now()-interval '3 days' then interval '8 hours'
  when newest>=now()-interval '45 days' then interval '12 hours'
  else interval '20 hours' end + pg_catalog.make_interval(mins=>(pg_catalog.random()*12)::integer)
 from (select max(j.published_at) newest from ezjobs.jobs j where j.source_provider=p_provider and j.source_board=p_slug
   and j.status='open' and not j.is_illustrative and j.professional_role) x
$$;
