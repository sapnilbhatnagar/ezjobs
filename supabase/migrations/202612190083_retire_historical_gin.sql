-- On the live service retire the redundant index concurrently first, after
-- confirming matching IDs and scores on the new path. No job rows change.
do $$
begin
 perform set_config('lock_timeout','2s',true);
 if not exists(select 1 from pg_index where indexrelid='ezjobs.jobs_search_recent'::regclass
       and indrelid='ezjobs.jobs'::regclass and indisvalid and indisready)
    or strpos(pg_get_functiondef('ezjobs._eligible(jsonb)'::regprocedure),'k.published_at >= timestamptz ''2026-11-27')=0
 then raise exception 'Verify migration 082 before retiring the old keyword index'; end if;
 drop index if exists ezjobs.jobs_search;
end $$;
