-- Deterministic edit conflicts are HTTP 409, not retryable transaction failures.
do $$declare definition text; begin
 select pg_catalog.pg_get_functiondef('ezjobs.update_application(text,bigint,jsonb,uuid)'::regprocedure) into definition;
 execute replace(definition,'errcode=''40001''','errcode=''PT409''');
end $$;
-- Keep each full description once. Metadata remains small and body words stay searchable.
set lock_timeout='5s';
alter table ezjobs.jobs alter column search_document set expression as (to_tsvector('english'::regconfig,search_text||' '||description));
update ezjobs.jobs j set search_text=concat_ws(' ',(select name from ezjobs.companies where id=j.company_id),title,department,location_label);
create index jobs_source_open_seen on ezjobs.jobs(source_provider,source_board,fetched_at desc,id) where status='open' and not is_illustrative;
analyze ezjobs.jobs;
