-- pg_net, Vault and cron are inert local fixtures. Exercise real signatures.
begin;
create extension if not exists pgcrypto with schema extensions;
create schema vault;
create view vault.decrypted_secrets as select 'ezjobs_collection_token' as name, repeat('a',64) as decrypted_secret;
create schema net;
create table net._http_response(id bigint,status_code int,timed_out boolean);
create table net.queue(id bigint generated always as identity,url text,headers jsonb);
create function net.http_post(url text,headers jsonb,timeout_milliseconds int) returns bigint language sql as $$
 insert into net.queue(url,headers) values($1,$2) returning id
$$;
create function net.http_get(url text,headers jsonb,timeout_milliseconds int) returns bigint language sql as $$
 insert into net.queue(url,headers) values($1,$2) returning id
$$;
alter table cron.job add column command text;
create function cron.alter_job(bigint,schedule text,command text) returns void language sql as $$
 update cron.job set schedule=$2,command=$3 where jobid=$1
$$;
select test_assert(not has_function_privilege('anon','ezjobs.route_feeds(text)','execute')
 and not has_function_privilege('authenticated','ezjobs.dispatch_feeds()','execute')
 and not has_table_privilege('service_role','ezjobs.feed_route','update'),'The operator owns routing');
select ezjobs.route_feeds('abcdefghijklmnopqrst');
select test_assert((select schedule='*/5 * * * *' and command='select ezjobs.dispatch_feeds()' from cron.job where jobname='ezjobs-sources'),'Limited Edge batches');
select ezjobs.dispatch_feeds();
select test_assert((select url='https://abcdefghijklmnopqrst.supabase.co/functions/v1/collect-feeds'
 and not (headers ? 'Authorization') and headers->>'x-ezjobs-signature'=encode(extensions.hmac(headers->>'x-ezjobs-time',encode(extensions.hmac('ezjobs/collect-feeds/v1',repeat('a',64),'sha256'),'hex'),'sha256'),'hex')
 from net.queue where id=1),'A signed poll cannot send the Vercel bearer to Edge');
insert into net._http_response values (1,200,false);
select ezjobs.dispatch_feeds();
insert into net._http_response values (2,503,false);
select ezjobs.dispatch_feeds();
select test_assert((select url='https://www.ezjobs.company/api/ingest?task=reserve' from net.queue where id=3) and (select pending is null and last_edge_status=503 and fallback_runs=1 and edge_runs=2 from ezjobs.feed_route),'One fallback on server error');
select ezjobs.dispatch_feeds();
select ezjobs.dispatch_feeds();
select test_assert((select pending is null and last_edge_status=0 and fallback_runs=2 and edge_runs=3 from ezjobs.feed_route),'Fallback on missing response');
select ezjobs.dispatch_feeds();
insert into net._http_response values (6,200,true);
select ezjobs.dispatch_feeds();
select test_assert((select fallback_runs=3 and edge_runs=4 from ezjobs.feed_route),'Timeout fallback');
select ezjobs.route_feeds(null);
select ezjobs.dispatch_feeds();
select test_assert((select schedule='*/10 * * * *' from cron.job where jobname='ezjobs-sources') and
 (select url='https://www.ezjobs.company/api/ingest' and headers ? 'Authorization' from net.queue where id=8),'Restore Vercel without changing credentials');
rollback;

begin;
update ezjobs.sources set next_poll_at=now()+interval '1 day';
insert into ezjobs.sources(id,company_id,provider,slug,provenance,next_poll_at,board_total,feed_etag)
select 'greenhouse:weight'||n,'monzo','greenhouse','weight'||n,'Test fixture',
 now()-make_interval(mins=>10-n),case when n=1 then 2400 else 800 end,'known' from generate_series(1,4) n;
select test_assert(jsonb_array_length(public.ezjobs_claim_sources(24))=1,'Oversized head still progresses');
select test_assert(jsonb_array_length(public.ezjobs_claim_sources(24))=2,'Limit cumulative board size');
select test_assert((select lease_token is null and next_poll_at<now() from ezjobs.sources where slug='weight4'),'Deferred feeds stay due');
update ezjobs.sources set next_poll_at=now()+interval '1 day',lease_token=null,lease_expires_at=null where slug like 'weight%';
insert into ezjobs.sources(id,company_id,provider,slug,provenance,next_poll_at,board_total)
select 'greenhouse:full'||n,'monzo','greenhouse','full'||n,'Test fixture',now()-make_interval(mins=>10-n),case when n=3 then 900 end from generate_series(1,4) n;
select test_assert(jsonb_array_length(public.ezjobs_claim_sources(24))=2,'Small first reads share a pass and a large one waits');
select test_assert(jsonb_array_length(public.ezjobs_claim_sources(24))=1,'A large first read has a pass to itself');
select test_assert(ezjobs.professional_role('Data Pipeline Engineer') and ezjobs.professional_role('IT Support Technician')
 and not ezjobs.professional_role('Program Manager - Future Opening') and not ezjobs.professional_role('Engineer-PIPELINE')
 and not ezjobs.professional_role('Field Installation Specialist'),'Apply title rules at ingestion');
rollback;

begin;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); batch jsonb;
begin
 perform test_assert(not has_function_privilege('anon','public.ezjobs_bulk_slot(uuid,text)','execute')
   and not has_function_privilege('authenticated','public.ezjobs_detail_batch(text[],text[])','execute'),
   'No public maintenance access');
 perform test_assert(public.ezjobs_bulk_slot(a,'expand'),'Expansion can start');
 perform test_assert(not public.ezjobs_bulk_slot(b,'collect') and not public.ezjobs_bulk_slot(b,'release'),
   'No overlapping workers or foreign release');
 perform test_assert(ezjobs.refresh_directory() is null,'Skip contended snapshot');
 update ezjobs.bulk_slot set expires=now()-interval '1 minute';
 perform test_assert(public.ezjobs_bulk_slot(b,'collect') and not public.ezjobs_bulk_slot(a,'release'),
   'Crash expiry with owner guard');
 perform test_assert(public.ezjobs_bulk_slot(b,'release'),'Owner release');
 update ezjobs.sources set next_poll_at=now()+interval '1 day';
 insert into ezjobs.sources(id,company_id,provider,slug,provenance,next_poll_at,board_total,feed_etag)
 select 'greenhouse:queue'||n,'monzo','greenhouse','queue'||n,'Test fixture',
   now()-make_interval(mins=>10-n),1,case when n=8 then 'known' end from generate_series(1,8) n;
 batch:=public.ezjobs_claim_sources(24);
 perform test_assert(jsonb_array_length(batch)=3 and batch @> '[{"id":"greenhouse:queue8"}]',
  'At most two first reads and room for an established feed');
end $$;
rollback;
