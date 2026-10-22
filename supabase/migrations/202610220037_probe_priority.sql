-- Check likely employers first: Scale-up sponsors (fast-growing companies), then Global Business
-- Mobility sponsors (international employers moving staff to London), then names with office
-- sector words. Sponsors licensed only for those routes are included too.
create or replace function public.ezjobs_probe_claim(p_limit integer default 12) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb; begin
 if p_limit<1 or p_limit>60 then raise exception using errcode='22023',message='Claim up to 60'; end if;
 if not (select probe_enabled from ezjobs.sponsor_register_meta) then return '[]'::jsonb; end if;
 with picked as (
  select r.norm,(pg_catalog.array_agg(r.name order by r.name))[1] as name,(pg_catalog.array_agg(r.town order by r.name))[1] as town,
   (pg_catalog.array_agg(r.rating order by r.name))[1] as rating,
   (select pg_catalog.array_agg(distinct x) from pg_catalog.unnest(pg_catalog.array_agg(pg_catalog.array_to_string(r.routes,'|'))) y, pg_catalog.unnest(pg_catalog.string_to_array(y,'|')) x) as routes,
   max(8*('Scale-up'=any(r.routes))::integer
    +4*(exists(select 1 from pg_catalog.unnest(r.routes) x where x like 'Global Business Mobility%'))::integer
    +(r.norm ~ '\m(technolog\w*|tech|labs?|software|digital|data|ai|analytics|capital|bank|payments?|fintech|health|bio\w*|therapeutics|robotics|security|cloud|games|studios?|media|energy|insurance|ventures|systems|platforms?|networks?|markets|trading|research|engineering|consulting|partners|financial)\M')::integer) as score
  from ezjobs.sponsor_register r join ezjobs.sponsor_register_meta m on r.generation=m.generation
  where r.london and length(r.norm) between 3 and 80
   and ('Skilled Worker'=any(r.routes) or 'Scale-up'=any(r.routes) or exists(select 1 from pg_catalog.unnest(r.routes) x where x like 'Global Business Mobility%'))
   and not exists(select 1 from ezjobs.sponsor_probes p where p.norm=r.norm)
   and not exists(select 1 from ezjobs.company_sponsors cs where cs.register_name=r.name)
  group by r.norm
 ), ordered as (select * from picked order by score desc,norm limit p_limit),
 claimed as (insert into ezjobs.sponsor_probes(norm,register_name) select norm,name from ordered on conflict do nothing returning norm)
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('norm',o.norm,'name',o.name,'town',o.town,'rating',o.rating,'routes',o.routes)),'[]'::jsonb)
 into result from ordered o join claimed c on c.norm=o.norm;
 return result;
end $$;

-- The count of London sponsors to check uses the same routes.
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
  'london_sponsors',(select count(distinct r.norm) from ezjobs.sponsor_register r where r.generation=m.generation and r.london
    and ('Skilled Worker'=any(r.routes) or 'Scale-up'=any(r.routes) or exists(select 1 from pg_catalog.unnest(r.routes) x where x like 'Global Business Mobility%'))),
  'probed',(select count(*) from ezjobs.sponsor_probes),
  'probed_today',(select count(*) from ezjobs.sponsor_probes p where p.probed_at>now()-interval '24 hours'),
  'suggestions',(select pg_catalog.jsonb_build_object('new',count(*) filter (where s.status='new'),'added',count(*) filter (where s.status='added'),
    'dismissed',count(*) filter (where s.status='dismissed')) from ezjobs.employer_suggestions s));
end $$;
