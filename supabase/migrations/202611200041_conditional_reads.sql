-- Conditional reads (20 November 2026). Vercel's free tier paused the site after collection used
-- more than its 4 hours of CPU a month: about 5,400 board reads a day, each parsing a whole feed
-- that had usually not changed. Greenhouse, Ashby and Lever answer "nothing changed" (HTTP 304)
-- to a request that names the version already held, so the collector now keeps each board's
-- version tag beside the snapshot it describes. The tag is written as
-- "<rules version>|<fingerprint>|<etag>" by the collector and trusted only while both match.

alter table ezjobs.sources
  add column if not exists feed_etag text check (feed_etag is null or length(feed_etag) <= 512);

-- The claim also hands out the version tag (otherwise unchanged from 202610220032).
CREATE OR REPLACE FUNCTION public.ezjobs_claim_sources(p_limit integer DEFAULT 12, p_ids text[] DEFAULT NULL::text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare token uuid:=gen_random_uuid(); result jsonb; begin
 if p_limit is null or p_limit<1 or p_limit>60 then raise exception 'Claim up to 60 sources'; end if;
 if p_ids is not null and pg_catalog.cardinality(p_ids)>60 then raise exception 'Claim up to 60 sources'; end if;
 with wanted as (select id from ezjobs.sources where enabled and next_poll_at<=now() and (lease_expires_at is null or lease_expires_at<now()) and (p_ids is null or id=any(p_ids)) order by next_poll_at,id limit p_limit for update skip locked), claimed as (
  update ezjobs.sources s set lease_token=token,lease_expires_at=now()+interval '2 minutes' from wanted w where s.id=w.id returning s.*)
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',s.id,'provider',s.provider,'slug',s.slug,'company_id',s.company_id,'company_name',c.name,'website',c.website,'lease',token,'feed_hash',s.feed_hash,'feed_etag',s.feed_etag,
 'locations',(select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('office_id',o.id,'city_id',ct.id,'name',ct.name,'country',co.name,'country_code',co.code)),'[]'::jsonb) from ezjobs.source_offices so join ezjobs.offices o on o.id=so.office_id join ezjobs.cities ct on ct.id=o.city_id join ezjobs.countries co on co.code=ct.country_code where so.source_id=s.id))),'[]'::jsonb)
 into result from claimed s join ezjobs.companies c on c.id=s.company_id;
 return result;
end $function$;

-- Records a board's version tag, only for the lease holder and only for the snapshot the
-- database holds (the fingerprint must match).
create or replace function public.ezjobs_set_source_etag(p_source_id text, p_lease uuid, p_feed_hash text, p_etag text)
returns void
language plpgsql
security definer
set search_path to ''
set statement_timeout to '5s'
as $function$
begin
 if p_etag is null or length(p_etag) > 512 then return; end if;
 update ezjobs.sources set feed_etag = p_etag
  where id = p_source_id and lease_token = p_lease and lease_expires_at >= now()
    and feed_hash is not null and feed_hash = p_feed_hash;
end $function$;
revoke all on function public.ezjobs_set_source_etag(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.ezjobs_set_source_etag(text, uuid, text, text) to service_role;

-- Fewer, larger runs: the collector every 10 minutes (it claims up to 48 boards a run, so each
-- board keeps its own cadence), and the sponsor board finder every 30 minutes.
select cron.alter_job((select jobid from cron.job where jobname = 'ezjobs-sources'), schedule := '*/10 * * * *');
select cron.alter_job((select jobid from cron.job where jobname = 'ezjobs-board-finder'), schedule := '2-59/30 * * * *');
