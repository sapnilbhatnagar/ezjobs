-- Mapbox map-load budget (20 October 2026). EzJobs must never pay for maps: each page that
-- starts a Mapbox map claims one load for the current month, and once the cap (kept below
-- Mapbox's 50,000 free web map loads) is reached the app falls back to the keyless map.
create table ezjobs.map_load_budget (
 month text primary key check (month ~ '^\d{4}-\d{2}$'),
 loads integer not null default 0 check (loads >= 0),
 updated_at timestamptz not null default now()
);
alter table ezjobs.map_load_budget enable row level security;
grant all on ezjobs.map_load_budget to service_role;

create function public.ezjobs_claim_map_load(p_cap integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare m text := to_char(now() at time zone 'utc', 'YYYY-MM'); used integer;
begin
 if p_cap is null or p_cap < 0 or p_cap > 50000 then raise exception using errcode='22023', message='Invalid cap'; end if;
 insert into ezjobs.map_load_budget (month, loads) values (m, 0) on conflict (month) do nothing;
 update ezjobs.map_load_budget set loads = loads + 1, updated_at = now()
  where month = m and loads < p_cap returning loads into used;
 if used is null then
  select loads into used from ezjobs.map_load_budget where month = m;
  return pg_catalog.jsonb_build_object('granted', false, 'month', m, 'loads', used, 'cap', p_cap);
 end if;
 return pg_catalog.jsonb_build_object('granted', true, 'month', m, 'loads', used, 'cap', p_cap);
end $$;
revoke all on function public.ezjobs_claim_map_load(integer) from public, anon, authenticated;
grant execute on function public.ezjobs_claim_map_load(integer) to service_role;
