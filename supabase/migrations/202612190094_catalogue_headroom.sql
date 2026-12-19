-- The complete catalogue now exceeds 8,000 rows. Preserve its exact order,
-- cursor, exclusions and grants. Deploy before raising the client page size.
set lock_timeout = '2s';
do $$
declare
 body text := pg_get_functiondef('public.ezjobs_directory_rows(timestamptz,timestamptz,text)'::regprocedure);
begin
 if strpos(body,'order by j.published_at desc,j.id limit 8000') = 0 or
    strpos(body,'j.professional_role') = 0 then
   raise exception 'Unexpected directory page function';
 end if;
 execute replace(body,'order by j.published_at desc,j.id limit 8000',
                      'order by j.published_at desc,j.id limit 12000');
end $$;

-- Slow the supplemental sponsor-name guessing task while free CPU is tight.
-- Leave verified employer and visa register refreshes on their own schedules.
select cron.alter_job((select jobid from cron.job where jobname='ezjobs-board-finder'),
 schedule := '7 */2 * * *');
