-- Operator-only maintenance after 096, PostgreSQL 17. Never scheduled.
-- Defaults to inspection. Run a single bounded step in a transaction using
-- SET LOCAL ezjobs.search_step = 'retire' or 'pack'. See docs/growth-plan.md.
-- VACUUM is a separate statement. No direct writes to TOAST or system tables.
set local lock_timeout='250ms';
set local statement_timeout='12s';
do $$
declare
 step text:=coalesce(current_setting('ezjobs.search_step',true),'inspect');
 store regclass;
 tail tid;
 moved int;
 mismatch int;
begin
 if step='inspect' then return; end if;
 if not pg_try_advisory_xact_lock(192026,96) then raise exception 'Already running'; end if;
 if pg_database_size(current_database())>=480000000 then raise exception 'Insufficient headroom'; end if;
 select reltoastrelid::regclass into strict store from pg_class where oid='ezjobs.jobs'::regclass;
 if exists(select from pg_stat_progress_vacuum where relid in ('ezjobs.jobs'::regclass,store))
 then raise exception 'Let VACUUM finish first'; end if;
 if (select count(*) from pg_trigger where tgrelid='ezjobs.jobs'::regclass
     and tgname in ('index_job_words','expire_job_words') and tgenabled='O')<>2
   or not exists(select from pg_index where indexrelid='ezjobs.jobs_search_recent'::regclass and indisvalid)
 then raise exception 'Verify search migration first'; end if;
 if step='retire' then
  -- Clear only reproducible, out-of-line vectors for closed or expired jobs.
  with target as materialized (
   select id from ezjobs.jobs where (status='closed' or published_at<now()-interval '23 days')
      and pg_column_toast_chunk_id(search_document) is not null
    order by ctid limit 100 for update skip locked
  ), cleared as (
   update ezjobs.jobs j set search_document=null from target t where t.id=j.id
   returning j.search_document
  ) select count(*),count(search_document) into moved,mismatch from cleared;
 elsif step='pack' then
  -- Get only the final 1,280 pages. Re-store identical text using ordinary
  -- row updates so PostgreSQL can reuse earlier space freed by VACUUM.
  if pg_relation_size(store)<128*1024*1024 then raise exception 'No large tail'; end if;
  tail:=('('||(pg_relation_size(store)/current_setting('block_size')::int-1280)||',0)')::tid;
  execute format($sql$
   with chunks as materialized (
    select distinct chunk_id from %s where ctid>=%L::tid
   ), target as materialized (
    select j.id,md5((to_jsonb(j)-'search_document')::text) digest
    from ezjobs.jobs j where
     pg_column_toast_chunk_id(j.description) in(select chunk_id from chunks)
     or pg_column_toast_chunk_id(j.search_document) in(select chunk_id from chunks)
    order by j.ctid limit 80 for update of j skip locked
   ), packed as (
    update ezjobs.jobs j set description=j.description||'' from target t where t.id=j.id
    returning t.digest is distinct from md5((to_jsonb(j)-'search_document')::text)
      or (j.status='open' and j.published_at>=now()-interval '21 days' and j.search_document is null) as changed
   ) select count(*),count(*) filter(where changed) from packed
  $sql$,store,tail) into moved,mismatch;
 else raise exception 'Unknown search maintenance step'; end if;
 if mismatch<>0 then raise exception 'Job integrity check failed'; end if;
 perform set_config('ezjobs.rows_moved',moved::text,true);
end $$;
select coalesce(current_setting('ezjobs.rows_moved',true),'0') as rows_moved,
 pg_database_size(current_database())::text as db_bytes,pg_relation_size(reltoastrelid)::text as toast_bytes
 from pg_class where oid='ezjobs.jobs'::regclass;
