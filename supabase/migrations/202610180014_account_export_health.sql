create function ezjobs._export_role(p_id text) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('title',j.title,'source_url',j.source_url,'company',c.name) from ezjobs.jobs j join ezjobs.companies c on c.id=j.company_id where j.id=p_id
$$;
revoke all on function ezjobs._export_role(text) from public,anon,authenticated;

-- Owner data is exported in bounded keyset pages, without exposing other accounts.
create function public.ezjobs_export_page(p_kind text,p_after text default '',p_limit integer default 100) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); result jsonb; begin
 if u is null then raise exception using errcode='42501',message='Sign in to export your account';end if;
 if p_limit is null or p_limit<1 or p_limit>100 or p_after is null or length(p_after)>180 then raise exception using errcode='22023',message='Invalid export page';end if;
 if p_kind='preferences' then
  with page as materialized(select p.job_id as cursor,(to_jsonb(p)-'user_id')||jsonb_build_object('role',ezjobs._export_role(p.job_id)) as body from ezjobs.role_preferences p where p.user_id=u and p.job_id>p_after order by p.job_id limit p_limit+1), returned as(select * from page order by cursor limit p_limit)
  select jsonb_build_object('items',coalesce((select jsonb_agg(body order by cursor) from returned),'[]'::jsonb),'next_cursor',case when(select count(*) from page)>p_limit then(select max(cursor) from returned)else null end)into result;
 elsif p_kind='applications' then
  with page as materialized(select a.job_id as cursor,(to_jsonb(a)-'user_id')||jsonb_build_object('role',ezjobs._export_role(a.job_id)) as body from ezjobs.applications a where a.user_id=u and a.job_id>p_after order by a.job_id limit p_limit+1), returned as(select * from page order by cursor limit p_limit)
  select jsonb_build_object('items',coalesce((select jsonb_agg(body order by cursor) from returned),'[]'::jsonb),'next_cursor',case when(select count(*) from page)>p_limit then(select max(cursor) from returned)else null end)into result;
 elsif p_kind='activity' then
  if p_after<>'' and p_after!~'^[0-9]{1,18}$' then raise exception using errcode='22023',message='Invalid activity cursor';end if;
  with page as materialized(select e.id as cursor,(to_jsonb(e)-'user_id')||jsonb_build_object('id',e.id::text) as body from ezjobs.application_events e where e.user_id=u and e.id>coalesce(nullif(p_after,''),'0')::bigint order by e.id limit p_limit+1), returned as(select * from page order by cursor limit p_limit)
  select jsonb_build_object('items',coalesce((select jsonb_agg(body order by cursor) from returned),'[]'::jsonb),'next_cursor',case when(select count(*) from page)>p_limit then(select max(cursor)::text from returned)else null end)into result;
 else raise exception using errcode='22023',message='Unknown export section';end if;
 return result;
end $$;
create index events_by_owner_cursor on ezjobs.application_events(user_id,id);
revoke all on function public.ezjobs_export_page(text,text,integer) from public,anon;
grant execute on function public.ezjobs_export_page(text,text,integer) to authenticated;

-- No user notes, credentials, request headers or personal identifiers in health.
create function public.ezjobs_health() returns jsonb
language plpgsql stable security definer set search_path='' set statement_timeout='5s' as $$
declare roles bigint; employers bigint; due integer; overdue integer; failures integer; last_ok timestamptz; runs jsonb:='[]'::jsonb; http jsonb:='[]'::jsonb;begin
 select count(*),count(distinct j.company_id) into roles,employers from ezjobs.jobs j where status='open' and not is_illustrative and fetched_at>now()-interval '3 days';
 select count(*)filter(where next_poll_at<=now()),count(*)filter(where next_poll_at<now()-interval '24 hours'),count(*)filter(where status='retry'),max(last_ok_at) into due,overdue,failures,last_ok from ezjobs.sources where enabled;
 if pg_catalog.to_regclass('cron.job_run_details') is not null then
  execute $q$select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select j.jobname,d.status,d.start_time,d.end_time from cron.job_run_details d join cron.job j on j.jobid=d.jobid where j.jobname like 'ezjobs-%' order by d.start_time desc limit 8)r$q$ into runs;
 end if;
 if pg_catalog.to_regclass('net._http_response') is not null then
  execute $q$select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select status_code,timed_out,created from net._http_response order by created desc limit 4)r$q$ into http;
 end if;
 return jsonb_build_object('checked_at',now(),'status',case when roles=0 or last_ok is null or last_ok<now()-interval '24 hours' or overdue>0 then 'degraded'else 'ok'end,'catalogue',jsonb_build_object('fresh_roles',roles,'employers',employers),'sources',jsonb_build_object('due',due,'overdue_24h',overdue,'retry',failures,'last_success',last_ok),'database_bytes',pg_catalog.pg_database_size(current_database()),'scheduler_runs',runs,'scheduled_http',http);
end $$;
revoke all on function public.ezjobs_health() from public,anon,authenticated;
grant execute on function public.ezjobs_health() to service_role;
