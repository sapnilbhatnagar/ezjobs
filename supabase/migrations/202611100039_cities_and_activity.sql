-- Cities you add, licensed sponsors in every city, and activity for administrators
-- (10 November 2026). The product is jobs on a map, not London on a map: an administrator adds a
-- city, finds the employers already hiring there, and makes it public, all from the admin portal.

-- 1. Public geographies carry what each city holds, biggest first, so the landing page, login and
--    the city menu show live cities without a request per city.
create or replace function public.ezjobs_geographies() returns jsonb
language sql stable security definer set search_path='' set statement_timeout='6s' as $$
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',c.id,'label',c.name,'country',co.name,'country_code',co.code,
  'timezone',c.timezone,'currency',c.currency,'lat',c.lat,'lng',c.lng,'zoom',c.zoom,'roles',n.roles,'companies',n.companies) order by n.roles desc,c.name),'[]'::jsonb)
 from ezjobs.cities c join ezjobs.countries co on co.code=c.country_code
 cross join lateral (select count(distinct j.id) as roles,count(distinct j.company_id) as companies
  from ezjobs.offices o join ezjobs.job_offices jo on jo.office_id=o.id join ezjobs.jobs j on j.id=jo.job_id
  where o.city_id=c.id and j.status='open' and not j.is_illustrative and j.fetched_at>=now()-interval '3 days' and j.published_at>=now()-interval '21 days'
   and not exists(select 1 from ezjobs.sources s where s.provider=j.source_provider and s.slug=j.source_board and not s.enabled)) n
 where c.enabled and co.enabled
$$;

-- 2. Administrators: every city with its employers, boards, fresh roles, and how many listed
--    boards already name it among their other places but are not yet read for it.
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
       and exists(select 1 from pg_catalog.jsonb_array_elements(coalesce(s.board_places,'[]'::jsonb)) p where lower(p->>'place')=lower(ct.name))
       and not exists(select 1 from ezjobs.source_offices so join ezjobs.offices o on o.id=so.office_id where so.source_id=s.id and o.city_id=ct.id))
    ) order by ct.name),'[]'::jsonb)
   from ezjobs.cities ct where ct.country_code=co.code)) order by co.enabled desc,co.name),'[]'::jsonb)
 into result from ezjobs.countries co;
 return result;
end $$;

-- Listed boards that hire in a city without being read for it yet, busiest first.
create function public.ezjobs_admin_city_candidates(p_city text) returns jsonb
language plpgsql stable security definer set search_path='' set statement_timeout='8s' as $$
declare c ezjobs.cities; result jsonb; begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 select * into c from ezjobs.cities where id=p_city;
 if c.id is null then raise exception using errcode='P0002',message='No such city'; end if;
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('source',x.id,'company_id',x.company_id,'name',x.name,'roles',x.roles) order by x.roles desc,x.id),'[]'::jsonb) into result
 from (select s.id,s.company_id,co.name,
   (select sum((p->>'count')::integer) from pg_catalog.jsonb_array_elements(coalesce(s.board_places,'[]'::jsonb)) p where lower(p->>'place')=lower(c.name)) as roles
  from ezjobs.sources s join ezjobs.companies co on co.id=s.company_id
  where s.enabled and exists(select 1 from pg_catalog.jsonb_array_elements(coalesce(s.board_places,'[]'::jsonb)) p where lower(p->>'place')=lower(c.name))
   and not exists(select 1 from ezjobs.source_offices so join ezjobs.offices o on o.id=so.office_id where so.source_id=s.id and o.city_id=c.id)
  order by 4 desc,1 limit 60) x;
 return result;
end $$;

-- A city goes public or back to collected-only. The last public city stays public.
create function public.ezjobs_admin_set_city(p_city text,p_public boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c ezjobs.cities; begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 if p_public is null then raise exception using errcode='22023',message='Choose public or hidden'; end if;
 select * into c from ezjobs.cities where id=p_city for update;
 if c.id is null then raise exception using errcode='P0002',message='No such city'; end if;
 if not p_public and not exists(select 1 from ezjobs.cities x join ezjobs.countries co on co.code=x.country_code where x.enabled and co.enabled and x.id<>c.id) then
  raise exception using errcode='22023',message='Keep at least one city public'; end if;
 update ezjobs.cities set enabled=p_public where id=c.id;
 if p_public then update ezjobs.countries set enabled=true where code=c.country_code and not enabled; end if;
 return pg_catalog.jsonb_build_object('id',c.id,'public',p_public);
end $$;

-- A new city, hidden until an administrator makes it public. The portal looks the place up and
-- sends its position, country, time zone and currency.
create function public.ezjobs_admin_add_city(p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_name text:=btrim(coalesce(p->>'name','')); v_code text:=upper(btrim(coalesce(p->>'country_code','')));
 v_country text:=btrim(coalesce(p->>'country','')); v_lat float8:=(p->>'lat')::float8; v_lng float8:=(p->>'lng')::float8;
 v_tz text:=btrim(coalesce(p->>'timezone','')); v_currency text:=upper(btrim(coalesce(p->>'currency','')));
 v_id text:=btrim(lower(pg_catalog.regexp_replace(btrim(coalesce(p->>'name','')),'[^A-Za-z0-9]+','-','g')),'-');
begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 if length(v_name) not between 2 and 60 or v_id!~'^[a-z][a-z0-9-]{1,59}$' or v_code!~'^[A-Z]{2}$' or v_lat is null or v_lng is null
  or v_lat not between -85 and 85 or v_lng not between -180 and 180 or v_currency!~'^[A-Z]{3}$'
  or not exists(select 1 from pg_catalog.pg_timezone_names t where t.name=v_tz)
 then raise exception using errcode='22023',message='Check the city details'; end if;
 if exists(select 1 from ezjobs.cities c where c.id=v_id or (c.country_code=v_code and lower(c.name)=lower(v_name))) then
  raise exception using errcode='23505',message='That city is already listed'; end if;
 if not exists(select 1 from ezjobs.countries co where co.code=v_code) then
  if length(v_country) not between 2 and 60 then raise exception using errcode='22023',message='Check the city details'; end if;
  insert into ezjobs.countries(code,name,enabled) values(v_code,v_country,false);
 end if;
 insert into ezjobs.cities(id,country_code,name,timezone,currency,lat,lng,zoom,enabled) values(v_id,v_code,v_name,v_tz,v_currency,v_lat,v_lng,13,false);
 return pg_catalog.jsonb_build_object('id',v_id,'name',v_name,'country_code',v_code);
end $$;

-- 3. The board finder covers licensed sponsors in every listed city, public cities first.
--    The Home Office register is a UK register, so it serves UK cities.
--    An administrator's search can be kept to one city.
drop function public.ezjobs_probe_claim(integer);
create function public.ezjobs_probe_claim(p_limit integer default 12,p_city text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb; begin
 if p_limit<1 or p_limit>60 or length(coalesce(p_city,''))>80 then raise exception using errcode='22023',message='Claim up to 60'; end if;
 if not (select probe_enabled from ezjobs.sponsor_register_meta) then return '[]'::jsonb; end if;
 with picked as (
  select r.norm,(pg_catalog.array_agg(r.name order by r.name))[1] as name,(pg_catalog.array_agg(r.town order by r.name))[1] as town,
   (pg_catalog.array_agg(r.rating order by r.name))[1] as rating,
   (pg_catalog.array_agg(ct.id order by ct.enabled desc,r.name))[1] as city_id,
   (pg_catalog.array_agg(ct.name order by ct.enabled desc,r.name))[1] as city_name,
   pg_catalog.bool_or(ct.enabled) as live,
   (select pg_catalog.array_agg(distinct x) from pg_catalog.unnest(pg_catalog.array_agg(pg_catalog.array_to_string(r.routes,'|'))) y, pg_catalog.unnest(pg_catalog.string_to_array(y,'|')) x) as routes,
   max(8*('Scale-up'=any(r.routes))::integer
    +4*(exists(select 1 from pg_catalog.unnest(r.routes) x where x like 'Global Business Mobility%'))::integer
    +(r.norm ~ '\m(technolog\w*|tech|labs?|software|digital|data|ai|analytics|capital|bank|payments?|fintech|health|bio\w*|therapeutics|robotics|security|cloud|games|studios?|media|energy|insurance|ventures|systems|platforms?|networks?|markets|trading|research|engineering|consulting|partners|financial)\M')::integer) as score
  from ezjobs.sponsor_register r join ezjobs.sponsor_register_meta m on r.generation=m.generation
  join ezjobs.cities ct on ct.country_code='GB' and ((ct.id='london' and r.london) or (ct.id<>'london' and lower(btrim(r.town))=lower(ct.name)))
  where length(r.norm) between 3 and 80 and (p_city is null or ct.id=p_city)
   and ('Skilled Worker'=any(r.routes) or 'Scale-up'=any(r.routes) or exists(select 1 from pg_catalog.unnest(r.routes) x where x like 'Global Business Mobility%'))
   and not exists(select 1 from ezjobs.sponsor_probes p where p.norm=r.norm)
   and not exists(select 1 from ezjobs.company_sponsors cs where cs.register_name=r.name)
  group by r.norm
 ), ordered as (select * from picked order by live desc,score desc,norm limit p_limit),
 claimed as (insert into ezjobs.sponsor_probes(norm,register_name) select norm,name from ordered on conflict do nothing returning norm)
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('norm',o.norm,'name',o.name,'town',o.town,'rating',o.rating,'routes',o.routes,'city_id',o.city_id,'city_name',o.city_name)),'[]'::jsonb)
 into result from ordered o join claimed c on c.norm=o.norm;
 return result;
end $$;

create or replace function public.ezjobs_probe_record(p_rows jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare n integer; begin
 if pg_catalog.jsonb_typeof(p_rows)<>'array' or pg_catalog.jsonb_array_length(p_rows)>200 then raise exception using errcode='22023',message='Record up to 200'; end if;
 update ezjobs.sponsor_probes p set found=f.found,probed_at=now()
 from (select r->>'norm' as norm,count(*) filter (where r->>'provider' is not null)::integer as found from pg_catalog.jsonb_array_elements(p_rows) r group by 1) f where p.norm=f.norm;
 insert into ezjobs.employer_suggestions(register_name,norm,town,rating,routes,provider,slug,city_id,board_total,here,fresh,sample)
 select r.register_name,r.norm,r.town,r.rating,coalesce(r.routes,'{}'),r.provider,r.slug,coalesce(r.city_id,'london'),coalesce(r.board_total,0),coalesce(r.here,0),coalesce(r.fresh,0),coalesce(r.sample,'[]')
 from pg_catalog.jsonb_to_recordset(p_rows) as r(register_name text,norm text,town text,rating text,routes text[],provider text,slug text,city_id text,board_total integer,here integer,fresh integer,sample jsonb)
 where r.provider in ('greenhouse','lever','ashby','workable','smartrecruiters','recruitee','teamtailor','bamboohr') and r.slug ~ '^[a-z0-9][a-z0-9-]{1,79}$' and r.here>0
  and r.register_name is not null and r.norm is not null
  and (r.city_id is null or exists(select 1 from ezjobs.cities ct where ct.id=r.city_id))
  and not exists(select 1 from ezjobs.sources s where s.provider=r.provider and lower(s.slug)=lower(r.slug))
 on conflict(provider,slug) do update set board_total=excluded.board_total,here=excluded.here,fresh=excluded.fresh,sample=excluded.sample,found_at=now()
 where ezjobs.employer_suggestions.status='new';
 get diagnostics n=row_count;
 return n;
end $$;

-- Suggestions name their city and can be narrowed to one.
create or replace function public.ezjobs_admin_suggestions(p jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_status text:=coalesce(nullif(p->>'status',''),'new'); q text:=lower(btrim(coalesce(p->>'q',''))); v_city text:=nullif(p->>'city','');
 v_size integer:=coalesce((p->>'size')::integer,20); v_page integer:=greatest(coalesce((p->>'page')::integer,1),1); result jsonb; begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 if v_status not in ('new','added','dismissed') or v_size not between 1 and 50 or length(q)>120 or length(coalesce(v_city,''))>80 then raise exception using errcode='22023',message='Invalid page'; end if;
 with rows as (select s.*,ezjobs.board_url(s.provider,s.slug) as url,(select ct.name from ezjobs.cities ct where ct.id=s.city_id) as city_name from ezjobs.employer_suggestions s
  where s.status=v_status and (v_city is null or s.city_id=v_city) and (q='' or lower(s.register_name) like '%'||q||'%' or s.slug like '%'||q||'%'))
 select pg_catalog.jsonb_build_object('total',(select count(*) from rows),'page',v_page,'size',v_size,
  'cities',(select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',x.city_id,'name',x.name,'count',x.n) order by x.n desc),'[]'::jsonb)
    from (select s.city_id,(select ct.name from ezjobs.cities ct where ct.id=s.city_id) as name,count(*) as n from ezjobs.employer_suggestions s where s.status=v_status group by s.city_id) x),
  'rows',coalesce((select pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x) order by x.fresh desc,x.here desc,x.found_at desc,x.id) from (select * from rows order by fresh desc,here desc,found_at desc,id limit v_size offset (v_page-1)*v_size) x),'[]'::jsonb))
 into result;
 return result;
end $$;

create or replace function public.ezjobs_admin_sponsor_status() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare m ezjobs.sponsor_register_meta; begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 select * into m from ezjobs.sponsor_register_meta;
 return pg_catalog.jsonb_build_object(
  'source_url',m.source_url,'published_at',m.published_at,'loaded_at',m.loaded_at,'organisations',m.organisations,'rows',m.row_count,
  'probe_enabled',m.probe_enabled,
  'matches',(select pg_catalog.jsonb_build_object(
    'confirmed',count(*) filter (where cs.status='confirmed'),'review',count(*) filter (where cs.status='review'),
    'rejected',count(*) filter (where cs.status='rejected')) from ezjobs.company_sponsors cs),
  'companies',(select count(*) from ezjobs.companies c where exists(select 1 from ezjobs.offices o where o.company_id=c.id)),
  -- Kept under its first name for the portal: licensed sponsors in every listed UK city.
  'london_sponsors',(select count(distinct r.norm) from ezjobs.sponsor_register r
    where r.generation=m.generation and length(r.norm) between 3 and 80
    and exists(select 1 from ezjobs.cities ct where ct.country_code='GB' and ((ct.id='london' and r.london) or (ct.id<>'london' and lower(btrim(r.town))=lower(ct.name))))
    and ('Skilled Worker'=any(r.routes) or 'Scale-up'=any(r.routes) or exists(select 1 from pg_catalog.unnest(r.routes) x where x like 'Global Business Mobility%'))),
  'probed',(select count(*) from ezjobs.sponsor_probes),
  'probed_today',(select count(*) from ezjobs.sponsor_probes p where p.probed_at>now()-interval '24 hours'),
  'suggestions',(select pg_catalog.jsonb_build_object('new',count(*) filter (where s.status='new'),'added',count(*) filter (where s.status='added'),
    'dismissed',count(*) filter (where s.status='dismissed')) from ezjobs.employer_suggestions s));
end $$;

-- 4. Activity for administrators: who is using their account and how, from the work members
--    already keep in EzJobs (saves, priorities, applications, explored companies, sign-ins), plus
--    the state of collection and the map budget. Nothing new is recorded about anyone.
create function public.ezjobs_admin_activity(p_days integer default 14) returns jsonb
language plpgsql stable security definer set search_path='' set statement_timeout='8s' as $$
declare result jsonb; begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 if p_days is null or p_days not between 7 and 90 then raise exception using errcode='22023',message='Choose 7 to 90 days'; end if;
 with touch as materialized (
  select r.user_id,r.updated_at as at from ezjobs.role_preferences r
  union all select e.user_id,e.at from ezjobs.application_events e
  union all select a.user_id,a.updated_at from ezjobs.applications a
  union all select x.user_id,x.updated_at from ezjobs.explored x
  union all select u.id,u.last_sign_in_at from auth.users u where u.last_sign_in_at is not null
 ), days as (
  select d::date as day from pg_catalog.generate_series((now() at time zone 'utc')::date-(p_days-1),(now() at time zone 'utc')::date,interval '1 day') d
 ), feed as (
  select r.updated_at as at,r.user_id,case when r.priority='top' then 'top_pick' when r.saved then 'saved' else 'unsaved' end as kind,r.job_id from ezjobs.role_preferences r
  union all select e.at,e.user_id,e.kind,e.job_id from ezjobs.application_events e where e.kind in ('stage','plan')
 )
 select pg_catalog.jsonb_build_object(
  'days',(select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('day',d.day,
    'signups',(select count(*) from auth.users u where (u.created_at at time zone 'utc')::date=d.day),
    'active',(select count(distinct t.user_id) from touch t where (t.at at time zone 'utc')::date=d.day)) order by d.day),'[]'::jsonb) from days d),
  'active_today',(select count(distinct t.user_id) from touch t where t.at>=now()-interval '24 hours'),
  'active_week',(select count(distinct t.user_id) from touch t where t.at>=now()-interval '7 days'),
  'new_week',(select count(*) from auth.users u where u.created_at>=now()-interval '7 days'),
  'saved',(select count(*) from ezjobs.role_preferences r where r.saved),
  'top_picks',(select count(*) from ezjobs.role_preferences r where r.priority='top'),
  'applications',(select count(*) from ezjobs.applications),
  'applied',(select count(*) from ezjobs.applications a where a.applied_at is not null),
  'members',(select coalesce(pg_catalog.jsonb_object_agg(m.id::text,pg_catalog.jsonb_build_object('saved',m.saved,'top_picks',m.top_picks,'applications',m.applications,'explored',m.explored,'last_active',m.last_active)),'{}'::jsonb)
   from (select u.id,
     (select count(*) from ezjobs.role_preferences r where r.user_id=u.id and r.saved) as saved,
     (select count(*) from ezjobs.role_preferences r where r.user_id=u.id and r.priority='top') as top_picks,
     (select count(*) from ezjobs.applications a where a.user_id=u.id) as applications,
     coalesce((select pg_catalog.cardinality(x.company_ids) from ezjobs.explored x where x.user_id=u.id),0) as explored,
     (select max(t.at) from touch t where t.user_id=u.id) as last_active
    from auth.users u order by u.created_at desc limit 500) m),
  'recent',(select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('at',f.at,'email',u.email,'kind',f.kind,'title',j.title,'company',c.name) order by f.at desc),'[]'::jsonb)
   from (select * from feed order by at desc limit 30) f join auth.users u on u.id=f.user_id
   left join ezjobs.jobs j on j.id=f.job_id left join ezjobs.companies c on c.id=j.company_id),
  'health',pg_catalog.jsonb_build_object(
   'collected_at',(select max(s.last_ok_at) from ezjobs.sources s where s.enabled),
   'boards',(select count(*) from ezjobs.sources s where s.enabled),
   'failing',(select count(*) from ezjobs.sources s where s.enabled and s.status='retry'),
   'stale',(select count(*) from ezjobs.sources s where s.enabled and (s.last_ok_at is null or s.last_ok_at<now()-interval '12 hours')),
   'posted_today',(select count(*) from ezjobs.jobs j where j.status='open' and not j.is_illustrative and j.posted_precision<>'unknown' and j.published_at>=now()-interval '24 hours'),
   'map_loads',coalesce((select b.loads from ezjobs.map_load_budget b where b.month=pg_catalog.to_char(now() at time zone 'utc','YYYY-MM')),0))
 ) into result;
 return result;
end $$;

revoke all on function public.ezjobs_probe_claim(integer,text) from public,anon,authenticated;
grant execute on function public.ezjobs_probe_claim(integer,text) to service_role;
revoke all on function public.ezjobs_admin_city_candidates(text),public.ezjobs_admin_set_city(text,boolean),public.ezjobs_admin_add_city(jsonb),
 public.ezjobs_admin_activity(integer) from public,anon;
grant execute on function public.ezjobs_admin_city_candidates(text),public.ezjobs_admin_set_city(text,boolean),public.ezjobs_admin_add_city(jsonb),
 public.ezjobs_admin_activity(integer) to authenticated,service_role;
