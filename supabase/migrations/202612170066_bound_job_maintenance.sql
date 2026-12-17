-- At recovery 22,372 of 29,028 open rows were already outside discovery.
-- Keep every current confirmation and every closure. For historical open
-- rows, persist the first confirmation each UTC day (the UI shows dates).
-- Source last_ok_at still advances on every verified snapshot.
set lock_timeout='2s';
do $$
declare
 body text;
 needle text;
 signature regprocedure;
begin
 for signature,needle in
   select oid::regprocedure,case proname
     when 'ezjobs_touch_source' then 'and fetched_at<p_started_at;'
     else 'and fetched_at is distinct from p_started_at;' end
   from pg_proc where pronamespace='public'::regnamespace
    and proname in ('ezjobs_touch_source','ezjobs_reconcile_source')
 loop
   body:=pg_get_functiondef(signature);
   if strpos(body,needle)=0 then raise exception 'Unexpected source function %',signature; end if;
   execute replace(body,needle,rtrim(needle,';')||$condition$
     and (published_at>=p_started_at-interval '21 days'
          or fetched_at<date_trunc('day',p_started_at,'UTC'));$condition$);
 end loop;
end $$;

-- A routine auto-analyze took 90 seconds on this instance. Neither the raw
-- description nor its word frequency sample is required for GIN lookup.
-- Leave vacuum enabled and keep ordinary column statistics for planning.
alter table ezjobs.jobs alter column description set statistics 0,
 alter column search_document set statistics 0,
 set (autovacuum_analyze_scale_factor=0.25);

-- Inspect the latest scheduler records through the runid primary key.
-- Missing runs still degrade the service instead of silently passing.
do $$
declare body text := pg_get_functiondef('public.ezjobs_health()'::regprocedure);
 needle text := 'from cron.job_run_details d join';
begin
 if strpos(body,needle)=0 then raise exception 'Unexpected scheduler definition'; end if;
 execute replace(body,needle,'from (select jobid,status,start_time,end_time from cron.job_run_details order by runid desc limit 100) d join');
end $$;
