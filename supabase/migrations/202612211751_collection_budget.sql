-- Coordinate CLI jobs and scheduled collectors across machines. A crashed
-- worker cannot hold a lease across the next three-minute poll.
set lock_timeout='2s';
create table ezjobs.bulk_slot (
 singleton boolean primary key default true check(singleton),
 owner uuid, expires timestamptz
);
insert into ezjobs.bulk_slot default values;
alter table ezjobs.bulk_slot enable row level security;
revoke all on ezjobs.bulk_slot from public,anon,authenticated,service_role;

create function public.ezjobs_bulk_slot(p_owner uuid,p_action text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if p_owner is null or p_action is null or p_action not in ('release','collect','expand') then return false; end if;
 if p_action='release' then
   update ezjobs.bulk_slot set owner=null,expires=null where owner=p_owner;
   return found;
 end if;
 if not pg_try_advisory_xact_lock(hashtext('ezjobs.bulk_slot')) then return false; end if;
 if exists(select from ezjobs.bulk_slot where expires>now()) then return false; end if;
 if not pg_try_advisory_xact_lock(hashtext('ezjobs.refresh_directory')) then return false; end if;
 if exists(select from pg_catalog.pg_stat_activity where datname=current_database()
    and pid<>pg_backend_pid() and backend_type='client backend' and state='active'
    and query_start<clock_timestamp()-interval '1 second') then return false; end if;
 if p_action='expand' and (pg_database_size(current_database())>=440000000
    or exists(select from ezjobs.sources where lease_expires_at>now())) then return false; end if;
 update ezjobs.bulk_slot set owner=p_owner,expires=clock_timestamp()+interval '90 seconds';
 return true;
end $$;
revoke all on function public.ezjobs_bulk_slot(uuid,text) from public,anon,authenticated;
grant execute on function public.ezjobs_bulk_slot(uuid,text) to service_role;

-- Avoid competing with a bulk write. Conflicting snapshots retain the last
-- complete version. The directory lock also protects the reverse race.
do $$
declare body text:=pg_get_functiondef('ezjobs.refresh_directory()'::regprocedure);
 anchor text:='select public.ezjobs_directory_cities() into cities;';
begin
 if strpos(body,anchor)=0 then raise exception 'Unknown snapshot'; end if;
 execute replace(body,anchor,'if exists(select from ezjobs.bulk_slot where expires>now()) then return null; end if;
 '||anchor);
end $$;

-- Preserve due order and the large-head exception. Skip excess new boards
-- *before* summing weights so established feeds behind them can still refresh.
CREATE OR REPLACE FUNCTION public.ezjobs_claim_sources(p_limit integer DEFAULT 12, p_ids text[] DEFAULT NULL::text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare token uuid:=gen_random_uuid(); result jsonb; begin
 if p_limit is null or p_limit<1 or p_limit>60 then raise exception 'Claim up to 60 sources'; end if;
 if p_ids is not null and pg_catalog.cardinality(p_ids)>60 then raise exception 'Claim up to 60 sources'; end if;
 with due as (
   select id,next_poll_at,feed_hash is null and feed_etag is null as initial,
     greatest(1,coalesce(board_total,60)) as roles
   from ezjobs.sources
   where enabled and next_poll_at<=now() and (lease_expires_at is null or lease_expires_at<now())
     and (p_ids is null or id=any(p_ids))
   order by next_poll_at,id limit 120 for update skip locked
 ), numbered as (
   select *,count(*) filter(where initial) over(order by next_poll_at,id) as first_reads
   from due
 ), bounded as (
   select id,next_poll_at,roles*case when initial then 4 else 1 end as weight
   from numbered where not initial or first_reads<=2
   order by next_poll_at,id limit p_limit
 ), wanted as (
   select id from (
     select id,sum(weight) over(order by next_poll_at,id) as running,
       row_number() over(order by next_poll_at,id) as position from bounded
   ) ranked where position=1 or running<=1800
   ), claimed as (
  update ezjobs.sources s set lease_token=token,lease_expires_at=now()+interval '2 minutes' from wanted w where s.id=w.id returning s.*)
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',s.id,'provider',s.provider,'slug',s.slug,'company_id',s.company_id,'company_name',c.name,'website',c.website,'lease',token,'feed_hash',s.feed_hash,'feed_etag',s.feed_etag,'reviewed_regions',s.reviewed_regions,
 'locations',(select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('office_id',o.id,'city_id',ct.id,'name',ct.name,'country',co.name,'country_code',co.code,'enabled',ct.enabled and co.enabled)),'[]'::jsonb) from ezjobs.source_offices so join ezjobs.offices o on o.id=so.office_id join ezjobs.cities ct on ct.id=o.city_id join ezjobs.countries co on co.code=ct.country_code where so.source_id=s.id))),'[]'::jsonb)
 into result from claimed s join ezjobs.companies c on c.id=s.company_id;
 return result;
end $function$;

-- One grouped scan instead of one volatile poll_interval() lookup per board.
-- Budget without the random delay, rounding capacity down, never up.
do $$
declare body text:=pg_get_functiondef('ezjobs.intake_boards(jsonb)'::regprocedure);
 anchor text:=$a$select coalesce(sum(86400/extract(epoch from ezjobs.poll_interval(provider,slug))),0) into load
   from ezjobs.sources where enabled;$a$;
begin
 if strpos(body,anchor)=0 then raise exception 'Unknown intake'; end if;
 execute replace(body,anchor,$b$select coalesce(sum(case
     when s.board_total>=400 then 3
     when j.newest>=now()-interval '1 day' then 6
     when j.newest>=now()-interval '3 days' then 3
     when j.newest>=now()-interval '45 days' then 2
     else 1.2 end),0) into load
   from ezjobs.sources s left join (
     select source_provider,source_board,max(published_at) newest from ezjobs.jobs
     where status='open' and not is_illustrative and professional_role
     group by source_provider,source_board
   ) j on j.source_provider=s.provider and j.source_board=s.slug
   where s.enabled;$b$);
end $$;

-- Leave headroom for in-flight work, account data and existing-role updates.
do $$
declare body text:=pg_get_functiondef('public.ezjobs_reconcile_source'::regproc);
begin
 if strpos(body,'>=470000000')=0 then raise exception 'Unknown reserve'; end if;
 execute replace(body,'>=470000000','>=440000000');
end $$;

-- The manual worker advances past misses within each source group. The
-- scheduler continues to sample two from just-confirmed boards.
create function public.ezjobs_detail_batch(p_sources text[],p_skipped text[]) returns jsonb
language sql stable security definer set search_path='' set statement_timeout='2s' as $$
 select coalesce(jsonb_agg(q),'[]'::jsonb) from (
   select j.id,j.title,j.source_board,j.source_job_id,j.source_url,j.published_at
   from ezjobs.sources s join ezjobs.jobs j on j.source_provider=s.provider
     and j.source_board=s.slug and j.company_id=s.company_id
   where s.provider='smartrecruiters' and s.enabled and s.id=any(p_sources)
     and cardinality(p_sources) between 1 and 24 and j.status='open'
     and j.professional_role and not j.is_illustrative and j.posted_precision<>'unknown'
     and j.published_at between now()-interval '21 days' and now()
     and j.fetched_at>=now()-interval '3 days' and octet_length(j.description)=0
     and j.source_url='https://jobs.smartrecruiters.com/'||s.slug||'/'||j.source_job_id
     and cardinality(p_skipped)<=500 and j.id<>all(p_skipped)
   order by (coalesce(j.listing_country='GB',false) or exists(
     select 1 from ezjobs.job_offices jo join ezjobs.offices o on o.id=jo.office_id
     join ezjobs.cities c on c.id=o.city_id where jo.job_id=j.id and c.country_code='GB'
   )) desc,j.published_at desc,j.id limit 4
 ) q
$$;
revoke all on function public.ezjobs_detail_batch(text[],text[]) from public,anon,authenticated;
grant execute on function public.ezjobs_detail_batch(text[],text[]) to service_role;

-- Keep 20 ticks/hour, away from maintenance (:00 + 5n) and the directory
-- (:02 + 5n). Do not reactivate a paused or manually rerouted collector.
do $$
declare tick bigint;
begin
 select jobid into tick from cron.job where jobname='ezjobs-sources' and schedule='*/3 * * * *';
 if tick is not null then
   perform cron.alter_job(tick,schedule:='1,4,6,9,13,16,19,21,24,28,31,34,36,39,43,46,49,51,54,58 * * * *');
 end if;
end $$;
