-- Keep recent postings fast, reduce redundant reads on quiet feeds.
-- Existing next_poll_at and leases are untouched. Roll back with the function in 052.
create or replace function ezjobs.poll_interval(p_provider text,p_slug text) returns interval
language sql volatile security definer set search_path='' as $$
 select case
  when exists(select 1 from ezjobs.sources where provider=p_provider and slug=p_slug and board_total>=400) then interval '4 hours'
  when exists(select 1 from ezjobs.jobs j where j.source_provider=p_provider and j.source_board=p_slug and j.status='open' and not j.is_illustrative and j.published_at>=now()-interval '1 day') then interval '90 minutes'
  when exists(select 1 from ezjobs.jobs j where j.source_provider=p_provider and j.source_board=p_slug and j.status='open' and not j.is_illustrative and j.published_at>=now()-interval '3 days') then interval '3 hours'
  when exists(select 1 from ezjobs.jobs j where j.source_provider=p_provider and j.source_board=p_slug and j.status='open' and not j.is_illustrative and j.published_at>=now()-interval '21 days') then interval '5 hours'
  else interval '8 hours' end
  + pg_catalog.make_interval(mins=>(pg_catalog.random()*8)::integer)
$$;
