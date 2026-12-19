-- 94.7% of the rolling team CPU allowance was in use on 19 December.
-- Preserve leases and next_poll_at. Only subsequent completed polls change.
-- Restore the function in 060 when measured capacity supports faster refreshes.
create or replace function ezjobs.poll_interval(p_provider text,p_slug text) returns interval
language sql volatile security definer set search_path='' as $$
 select case
  when exists(select 1 from ezjobs.sources where provider=p_provider and slug=p_slug and board_total>=400) then interval '6 hours'
  when exists(select 1 from ezjobs.jobs j where j.source_provider=p_provider and j.source_board=p_slug and j.status='open' and not j.is_illustrative and j.professional_role and j.published_at>=now()-interval '1 day') then interval '2 hours'
  when exists(select 1 from ezjobs.jobs j where j.source_provider=p_provider and j.source_board=p_slug and j.status='open' and not j.is_illustrative and j.professional_role and j.published_at>=now()-interval '3 days') then interval '4 hours'
  when exists(select 1 from ezjobs.jobs j where j.source_provider=p_provider and j.source_board=p_slug and j.status='open' and not j.is_illustrative and j.professional_role and j.published_at>=now()-interval '21 days') then interval '6 hours'
  else interval '12 hours' end
  + pg_catalog.make_interval(mins=>(pg_catalog.random()*8)::integer)
$$;
