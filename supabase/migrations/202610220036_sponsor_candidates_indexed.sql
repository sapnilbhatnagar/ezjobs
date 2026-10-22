-- Candidate lookups as separate indexed reads (the combined OR scanned the whole register).
-- Prefixes use a byte-order index: names starting "monzo " sit between "monzo " and "monzo!".
drop index if exists ezjobs.sponsor_register_norm;
create index sponsor_register_norm_c on ezjobs.sponsor_register(generation,(norm collate "C"));

create or replace function public.ezjobs_sponsor_candidates(p_keys text[]) returns jsonb
language sql stable security definer set search_path='' set statement_timeout='20s' as $$
 with m as (select generation as g from ezjobs.sponsor_register_meta),
 keys as (select distinct k from pg_catalog.unnest(p_keys[1:400]) k where k ~ '^[a-z0-9 ]{2,200}$'),
 hits as (
  select r.id from keys, m, lateral (select r.id from ezjobs.sponsor_register r where r.generation=m.g and (r.norm collate "C")=(keys.k collate "C") limit 20) r
  union select r.id from keys, m, lateral (select r.id from ezjobs.sponsor_register r where r.generation=m.g and r.key=replace(keys.k,' ','') limit 20) r
  union select r.id from keys, m, lateral (select r.id from ezjobs.sponsor_register r where r.generation=m.g and r.trading=keys.k limit 20) r
  union select r.id from keys, m, lateral (select r.id from ezjobs.sponsor_register r where r.generation=m.g
   and (r.norm collate "C")>=((keys.k||' ') collate "C") and (r.norm collate "C")<((keys.k||'!') collate "C") limit 30) r
 )
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',r.id,'name',r.name,'norm',r.norm,'key',r.key,'trading',r.trading,
  'town',r.town,'county',r.county,'london',r.london,'rating',r.rating,'routes',r.routes)),'[]'::jsonb)
 from ezjobs.sponsor_register r join hits h on h.id=r.id
$$;
revoke all on function public.ezjobs_sponsor_candidates(text[]) from public,anon,authenticated;
grant execute on function public.ezjobs_sponsor_candidates(text[]) to service_role;
