-- The sponsor claim of migration 039 joined every register row to every city and ran past the
-- statement timeout on the full register. London rows and other cities' rows are now read
-- separately (the second by a hash join on the town), which answers in well under a second.
create or replace function public.ezjobs_probe_claim(p_limit integer default 12,p_city text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb; begin
 if p_limit<1 or p_limit>60 or length(coalesce(p_city,''))>80 then raise exception using errcode='22023',message='Claim up to 60'; end if;
 if not (select probe_enabled from ezjobs.sponsor_register_meta) then return '[]'::jsonb; end if;
 with towns as materialized (
  select ct.id,ct.name,ct.enabled,lower(ct.name) as town from ezjobs.cities ct where ct.country_code='GB' and (p_city is null or ct.id=p_city)
 ), eligible as (
  select r.norm,r.name,r.town,r.rating,r.routes,t.id as city_id,t.name as city_name,t.enabled as live
  from ezjobs.sponsor_register r join ezjobs.sponsor_register_meta m on r.generation=m.generation join towns t on t.id='london' where r.london
  union all
  select r.norm,r.name,r.town,r.rating,r.routes,t.id,t.name,t.enabled
  from ezjobs.sponsor_register r join ezjobs.sponsor_register_meta m on r.generation=m.generation join towns t on t.id<>'london' and t.town=lower(btrim(r.town)) where not r.london
 ), picked as (
  select r.norm,(pg_catalog.array_agg(r.name order by r.name))[1] as name,(pg_catalog.array_agg(r.town order by r.name))[1] as town,
   (pg_catalog.array_agg(r.rating order by r.name))[1] as rating,
   (pg_catalog.array_agg(r.city_id order by r.live desc,r.name))[1] as city_id,
   (pg_catalog.array_agg(r.city_name order by r.live desc,r.name))[1] as city_name,
   pg_catalog.bool_or(r.live) as live,
   (select pg_catalog.array_agg(distinct x) from pg_catalog.unnest(pg_catalog.array_agg(pg_catalog.array_to_string(r.routes,'|'))) y, pg_catalog.unnest(pg_catalog.string_to_array(y,'|')) x) as routes,
   max(8*('Scale-up'=any(r.routes))::integer
    +4*(exists(select 1 from pg_catalog.unnest(r.routes) x where x like 'Global Business Mobility%'))::integer
    +(r.norm ~ '\m(technolog\w*|tech|labs?|software|digital|data|ai|analytics|capital|bank|payments?|fintech|health|bio\w*|therapeutics|robotics|security|cloud|games|studios?|media|energy|insurance|ventures|systems|platforms?|networks?|markets|trading|research|engineering|consulting|partners|financial)\M')::integer) as score
  from eligible r
  where length(r.norm) between 3 and 80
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

-- The count of sponsors still to search uses the same two reads.
create or replace function public.ezjobs_admin_sponsor_status() returns jsonb
language plpgsql stable security definer set search_path='' set statement_timeout='8s' as $$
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
  'london_sponsors',(select count(distinct x.norm) from (
    select r.norm,r.routes from ezjobs.sponsor_register r where r.generation=m.generation and r.london
    union all
    select r.norm,r.routes from ezjobs.sponsor_register r join ezjobs.cities ct on ct.country_code='GB' and ct.id<>'london' and lower(ct.name)=lower(btrim(r.town))
     where r.generation=m.generation and not r.london) x
    where length(x.norm) between 3 and 80
    and ('Skilled Worker'=any(x.routes) or 'Scale-up'=any(x.routes) or exists(select 1 from pg_catalog.unnest(x.routes) y where y like 'Global Business Mobility%'))),
  'probed',(select count(*) from ezjobs.sponsor_probes),
  'probed_today',(select count(*) from ezjobs.sponsor_probes p where p.probed_at>now()-interval '24 hours'),
  'suggestions',(select pg_catalog.jsonb_build_object('new',count(*) filter (where s.status='new'),'added',count(*) filter (where s.status='added'),
    'dismissed',count(*) filter (where s.status='dismissed')) from ezjobs.employer_suggestions s));
end $$;
