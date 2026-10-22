-- A confirmed unchanged board is healthy again: clear a failing status left by an earlier read.
CREATE OR REPLACE FUNCTION public.ezjobs_touch_source(p_source_id text, p_lease uuid, p_feed_hash text, p_started_at timestamp with time zone, p_run uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '10s'
AS $function$
declare s ezjobs.sources; begin
 select * into s from ezjobs.sources where id=p_source_id for update;
 if exists(select 1 from ezjobs.ingestion_runs where id=p_run and provider=s.provider and board=s.slug and status='success') then return pg_catalog.jsonb_build_object('already_applied',true); end if;
 if s.id is null or not s.enabled or p_lease is null or s.lease_token is distinct from p_lease or s.lease_expires_at<now() then raise exception using errcode='PT409',message='The source lease expired'; end if;
 if p_started_at is null or p_started_at>now()+interval '1 minute' or s.last_ok_at>p_started_at then raise exception using errcode='PT409',message='A newer source snapshot exists'; end if;
 if s.feed_hash is null or p_feed_hash is distinct from s.feed_hash or s.last_ok_at is null then raise exception using errcode='PT409',message='The source needs a full snapshot'; end if;
 update ezjobs.jobs set fetched_at=p_started_at where source_provider=s.provider and source_board=s.slug and status='open' and fetched_at<p_started_at;
 update ezjobs.sources set last_ok_at=p_started_at,last_polled_at=now(),next_poll_at=now()+ezjobs.poll_interval(s.provider,s.slug),fail_streak=0,empty_observations=0,last_error=null,status=case when s.open_count>0 then 'live' else 'empty' end,lease_token=null,lease_expires_at=null where id=s.id;
 insert into ezjobs.ingestion_runs(id,provider,board,started_at,finished_at,status,fetched_count,accepted_count) values(p_run,s.provider,s.slug,p_started_at,now(),'success',s.open_count,s.open_count);
 return pg_catalog.jsonb_build_object('unchanged',true,'open',s.open_count);
end $function$;
-- Boards stuck as failing after such a read.
update ezjobs.sources set status=case when open_count>0 then 'live' else 'empty' end where status='retry' and last_error is null and fail_streak=0;
