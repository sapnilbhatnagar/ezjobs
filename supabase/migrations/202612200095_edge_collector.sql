-- Stage with the original schedule untouched. Activate only after a signed
-- canary against this project's function. No service key belongs in pg_cron.
create table ezjobs.feed_route (
 singleton boolean primary key default true check (singleton),
 project_ref text check (project_ref ~ '^[a-z0-9]{20}$'),
 pending bigint,
 edge_runs bigint not null default 0,
 fallback_runs bigint not null default 0,
 last_edge_status integer,
 last_fallback_at timestamptz
);
insert into ezjobs.feed_route default values;
alter table ezjobs.feed_route enable row level security;
revoke all on ezjobs.feed_route from public,anon,authenticated,service_role;

create function ezjobs.dispatch_feeds() returns bigint
language plpgsql set search_path='' as $$
declare
 r ezjobs.feed_route%rowtype;
 token text;
 signing_key text;
 stamp text;
 request_id bigint;
 previous_status integer;
begin
 select * into strict r from ezjobs.feed_route for update;
 select decrypted_secret into strict token from vault.decrypted_secrets where name='ezjobs_collection_token';
 if token is null or token !~ '^[a-f0-9]{64}$' then raise exception 'Missing collector key'; end if;
 -- The previous request had 55s to finish before this five-minute tick.
 -- A timeout, missing response or non-success status sends one batch to
 -- the existing collector, then tries Edge again. Never repeat a lease.
 if r.pending is not null then
  select status_code into previous_status from net._http_response
   where id=r.pending and timed_out is not true;
  previous_status:=coalesce(previous_status,0);
 end if;
 if r.project_ref is null or previous_status is not null and previous_status<>200 then
  request_id:=net.http_get(url:='https://www.ezjobs.company/api/ingest'||case when r.project_ref is null then '' else '?task=reserve' end,
   headers:=jsonb_build_object('Authorization','Bearer '||token),timeout_milliseconds:=55000);
  update ezjobs.feed_route set pending=null,last_edge_status=previous_status,
    fallback_runs=fallback_runs+1,last_fallback_at=now();
 else
  stamp:=floor(extract(epoch from clock_timestamp()))::bigint::text;
  signing_key:=encode(extensions.hmac('ezjobs/collect-feeds/v1',token,'sha256'),'hex');
  request_id:=net.http_post(
   url:='https://'||r.project_ref||'.supabase.co/functions/v1/collect-feeds',
   headers:=jsonb_build_object('Content-Type','application/json','x-ezjobs-time',stamp,
     'x-ezjobs-signature',encode(extensions.hmac(stamp,signing_key,'sha256'),'hex')),
   timeout_milliseconds:=55000);
  update ezjobs.feed_route set pending=request_id,edge_runs=edge_runs+1,
   last_edge_status=coalesce(previous_status,last_edge_status);
 end if;
 return request_id;
end $$;
revoke all on function ezjobs.dispatch_feeds() from public,anon,authenticated,service_role;

-- Two half-size batches per ten minutes keep the 6,912 daily slot ceiling.
-- NULL restores the original ten-minute schedule. Only the operator may switch.
create function ezjobs.route_feeds(p_ref text) returns void
language plpgsql set search_path='' as $$
declare job bigint; begin
 select jobid into strict job from cron.job where jobname='ezjobs-sources';
 update ezjobs.feed_route set project_ref=p_ref,pending=null;
 perform cron.alter_job(job,schedule:=case when p_ref is null then '*/10 * * * *' else '*/5 * * * *' end,
    command:='select ezjobs.dispatch_feeds()');
end $$;
revoke all on function ezjobs.route_feeds(text) from public,anon,authenticated,service_role;

-- Reconfiguring the collector's secret must preserve the selected transport.
create or replace function public.ezjobs_schedule_collection(p_url text,p_token text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare secret_id uuid; job bigint; cadence text; begin
 if p_url is distinct from 'https://www.ezjobs.company/api/ingest' or p_token is null or p_token!~'^[a-f0-9]{64}$' then
  raise exception 'Invalid collection destination';
 end if;
 select id into secret_id from vault.secrets where name='ezjobs_collection_token';
 if secret_id is null then
  perform vault.create_secret(p_token,'ezjobs_collection_token','EzJobs scheduled collector');
 else
  perform vault.update_secret(secret_id,p_token,'ezjobs_collection_token','EzJobs scheduled collector');
 end if;
 select case when project_ref is null then '10' else '5' end into strict cadence from ezjobs.feed_route;
 select cron.schedule('ezjobs-sources','*/'||cadence||' * * * *','select ezjobs.dispatch_feeds()') into job;
 perform cron.schedule('ezjobs-private-maintenance','*/5 * * * *','select public.ezjobs_maintain(2000)');
 return jsonb_build_object('job',job,'cadence',cadence||' minutes');
end $$;
revoke all on function public.ezjobs_schedule_collection(text,text) from public,anon,authenticated;
grant execute on function public.ezjobs_schedule_collection(text,text) to service_role;
