-- Health reflects recent scheduler and HTTP failures, rather than only catalogue freshness.
create or replace function public.ezjobs_health() returns jsonb
language plpgsql stable security definer set search_path='' set statement_timeout='5s' as $$
declare roles bigint; employers bigint; due integer; overdue integer; failures integer; last_ok timestamptz; runs jsonb:='[]'::jsonb; http jsonb:='[]'::jsonb; scheduler_problem boolean:=false;begin
 select count(*),count(distinct j.company_id) into roles,employers from ezjobs.jobs j where status='open' and not is_illustrative and fetched_at>now()-interval '3 days';
 select count(*)filter(where next_poll_at<=now()),count(*)filter(where next_poll_at<now()-interval '24 hours'),count(*)filter(where status='retry'),max(last_ok_at) into due,overdue,failures,last_ok from ezjobs.sources where enabled;
 if pg_catalog.to_regclass('cron.job_run_details') is not null then
  execute $q$select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select distinct on(j.jobname) j.jobname,d.status,d.start_time,d.end_time from cron.job_run_details d join cron.job j on j.jobid=d.jobid where j.jobname in ('ezjobs-sources','ezjobs-private-maintenance') order by j.jobname,d.start_time desc)r$q$ into runs;
 scheduler_problem:=jsonb_array_length(runs)<2 or exists(select 1 from jsonb_array_elements(runs) r where r->>'status' not in ('succeeded','running') or (r->>'start_time')::timestamptz<now()-case when r->>'jobname'='ezjobs-sources' then interval '35 minutes' else interval '15 minutes' end);
 end if;
 if pg_catalog.to_regclass('net._http_response') is not null then
  execute $q$select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select status_code,timed_out,created from net._http_response order by created desc limit 4)r$q$ into http;
  scheduler_problem:=scheduler_problem or jsonb_array_length(http)=0 or coalesce((http->0->>'status_code')::integer,0) not between 200 and 299 or coalesce((http->0->>'timed_out')::boolean,false);
 end if;
 return jsonb_build_object('checked_at',now(),'status',case when roles=0 or last_ok is null or last_ok<now()-interval '24 hours' or overdue>0 or scheduler_problem then 'degraded'else 'ok'end,'catalogue',jsonb_build_object('fresh_roles',roles,'employers',employers),'sources',jsonb_build_object('due',due,'overdue_24h',overdue,'retry',failures,'last_success',last_ok),'database_bytes',pg_catalog.pg_database_size(current_database()),'scheduler_runs',runs,'scheduled_http',http);
end $$;
revoke all on function public.ezjobs_health() from public,anon,authenticated;
grant execute on function public.ezjobs_health() to service_role;
