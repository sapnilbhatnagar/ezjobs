-- Operational history has a finite retention window, independent of application work.
create index ingestion_retention on ezjobs.ingestion_runs(finished_at,id) where finished_at is not null;
create or replace function public.ezjobs_maintain(p_limit integer default 500) returns jsonb
language plpgsql security definer set search_path='' as $$
declare receipts integer; roles integer; runs integer; begin
 if p_limit<1 or p_limit>2000 then raise exception 'Invalid maintenance batch';end if;
 with target as (select user_id,request_id from ezjobs.mutation_receipts where created_at<now()-interval '7 days' order by created_at limit p_limit for update skip locked)
 delete from ezjobs.mutation_receipts r using target t where r.user_id=t.user_id and r.request_id=t.request_id;get diagnostics receipts=row_count;
 with target as (select j.id from ezjobs.jobs j where j.status='closed' and j.updated_at<now()-interval '30 days' and not exists(select 1 from ezjobs.applications a where a.job_id=j.id) and not exists(select 1 from ezjobs.role_preferences p where p.job_id=j.id) order by j.updated_at limit p_limit for update skip locked)
 delete from ezjobs.jobs j using target t where j.id=t.id;get diagnostics roles=row_count;
 with target as (select id from ezjobs.ingestion_runs where finished_at<now()-interval '30 days' order by finished_at,id limit p_limit for update skip locked)
 delete from ezjobs.ingestion_runs r using target t where r.id=t.id;get diagnostics runs=row_count;
 return pg_catalog.jsonb_build_object('receipts',receipts,'unreferenced_closed_roles',roles,'old_source_runs',runs);
end $$;
