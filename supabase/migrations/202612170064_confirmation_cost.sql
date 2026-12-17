-- A conditional 304 advances fetched_at for every role on a board. Indexing
-- that timestamp forces all indexes (including full text) to be rewritten.
-- Keep the board prefix and accelerate poll_interval's recent-post checks.
set lock_timeout = '2s';
set statement_timeout = '12s';
create index jobs_source_open_published on ezjobs.jobs
 (source_provider,source_board,published_at desc,id)
 where status='open' and not is_illustrative;
drop index ezjobs.jobs_source_open_seen;

-- Count eligible roles rather than all recently contacted postings, including
-- historical records. Leave the service-only grants and scheduler checks intact.
do $$
declare body text := pg_get_functiondef('public.ezjobs_health()'::regprocedure);
 old_filter text := 'and fetched_at>now()-interval ''3 days'';';
begin
 if strpos(body,old_filter)=0 then raise exception 'Unexpected health definition'; end if;
 execute replace(body,old_filter,$filter$and j.fetched_at>=now()-interval '3 days'
   and j.published_at between now()-interval '21 days' and now()
   and j.source_url like 'https://%'
   and not exists(select from ezjobs.sources s where s.provider=j.source_provider and s.slug=j.source_board and not s.enabled)
   and exists(select from ezjobs.job_offices jo join ezjobs.offices o on o.id=jo.office_id
     join ezjobs.cities ct on ct.id=o.city_id join ezjobs.countries co on co.code=ct.country_code
     where jo.job_id=j.id and ct.enabled and co.enabled);$filter$);
end $$;
