-- Rebuild searchable content only when employer content changes.
create or replace function public.ezjobs_reconcile_source(p_source_id text,p_lease uuid,p_jobs jsonb,p_fetched_count integer,p_started_at timestamptz,p_run uuid) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='25s' as $$
declare s ezjobs.sources; ids text[]; n integer; closed integer:=0; begin
 select * into s from ezjobs.sources where id=p_source_id for update;
 if exists(select 1 from ezjobs.ingestion_runs where id=p_run and provider=s.provider and board=s.slug and status='success') then return pg_catalog.jsonb_build_object('already_applied',true); end if;
 if s.id is null or not s.enabled or p_lease is null or s.lease_token is distinct from p_lease or s.lease_expires_at<now() then raise exception using errcode='PT409',message='The source lease expired'; end if;
 if p_started_at is null or p_started_at>now()+interval '1 minute' or s.last_ok_at>p_started_at then raise exception using errcode='PT409',message='A newer source snapshot exists'; end if;
 if pg_catalog.jsonb_typeof(p_jobs)<>'array' or pg_catalog.jsonb_array_length(p_jobs)>3000 or p_fetched_count<pg_catalog.jsonb_array_length(p_jobs) or pg_catalog.octet_length(p_jobs::text)>20000000 then raise exception 'Invalid source snapshot'; end if;
 select coalesce(array_agg(j->>'id'),'{}'::text[]) into ids from pg_catalog.jsonb_array_elements(p_jobs) j;
 n:=pg_catalog.cardinality(ids);
 if exists(select 1 from pg_catalog.jsonb_array_elements(p_jobs)j where pg_catalog.jsonb_typeof(j->'office_ids') is distinct from 'array' or pg_catalog.jsonb_array_length(j->'office_ids')=0 or exists(select 1 from pg_catalog.jsonb_array_elements_text(j->'office_ids')o where not exists(select 1 from ezjobs.source_offices where source_id=s.id and office_id=o))) then raise exception 'Invalid role location'; end if;
 if n<>(select count(distinct id) from unnest(ids)id) or exists(select 1 from pg_catalog.jsonb_array_elements(p_jobs)j where nullif(j->>'id','') is null or nullif(j->>'source_job_id','') is null or nullif(j->>'title','') is null or j->>'source_url'!~'^https://') then raise exception 'Incomplete role identity'; end if;
 if exists(select 1 from ezjobs.jobs where id=any(ids) and (company_id<>s.company_id or source_provider<>s.provider or source_board<>s.slug)) then raise exception 'Source identity collision'; end if;
 if n=0 and (s.open_count>0 or exists(select 1 from ezjobs.jobs where source_provider=s.provider and source_board=s.slug and status='open')) and s.empty_observations<1 then
  update ezjobs.sources set empty_observations=empty_observations+1,last_polled_at=now(),next_poll_at=now()+interval '15 minutes',lease_token=null,lease_expires_at=null,last_error='empty_snapshot_pending_confirmation' where id=s.id;
  return pg_catalog.jsonb_build_object('accepted',0,'closed',0,'awaiting_confirmation',true);
 end if;
 insert into ezjobs.jobs as existing(id,company_id,title,team,department,workplace,seniority,salary_min,salary_max,currency,location_label,description,search_text,source_provider,source_board,source_job_id,source_url,published_at,posted_precision,fetched_at,status)
 select j.id,s.company_id,j.title,j.team,j.department,j.workplace,j.seniority,j.salary_min,j.salary_max,j.currency,j.location_label,j.description,j.search_text,s.provider,s.slug,j.source_job_id,j.source_url,j.published_at,j.posted_precision,p_started_at,'open'
 from pg_catalog.jsonb_to_recordset(p_jobs) as j(id text,title text,team text,department text,workplace text,seniority text,salary_min integer,salary_max integer,currency text,location_label text,description text,search_text text,source_job_id text,source_url text,published_at timestamptz,posted_precision text)
 on conflict(id) do update set title=excluded.title,team=excluded.team,department=excluded.department,workplace=excluded.workplace,seniority=excluded.seniority,salary_min=excluded.salary_min,salary_max=excluded.salary_max,currency=excluded.currency,location_label=excluded.location_label,description=excluded.description,search_text=excluded.search_text,source_url=excluded.source_url,published_at=case when excluded.posted_precision='unknown' then existing.published_at else excluded.published_at end,posted_precision=excluded.posted_precision,updated_at=now(),status='open'
 where (existing.title,existing.team,existing.department,existing.workplace,existing.seniority,existing.salary_min,existing.salary_max,existing.currency,existing.location_label,existing.description,existing.search_text,existing.source_url,existing.published_at,existing.posted_precision,existing.status)
 is distinct from (excluded.title,excluded.team,excluded.department,excluded.workplace,excluded.seniority,excluded.salary_min,excluded.salary_max,excluded.currency,excluded.location_label,excluded.description,excluded.search_text,excluded.source_url,case when excluded.posted_precision='unknown' then existing.published_at else excluded.published_at end,excluded.posted_precision,'open');
 -- Unchanged descriptions keep their stored text/vector. Refresh evidence separately.
 update ezjobs.jobs set fetched_at=p_started_at where id=any(ids) and source_provider=s.provider and source_board=s.slug and fetched_at is distinct from p_started_at;
 -- Locations are the current source assignment, not an append-only union.
 delete from ezjobs.job_offices jo using pg_catalog.jsonb_array_elements(p_jobs) j where jo.job_id=j->>'id' and not (j->'office_ids' ? jo.office_id);
 insert into ezjobs.job_offices(job_id,office_id) select j->>'id',office from pg_catalog.jsonb_array_elements(p_jobs) j cross join lateral pg_catalog.jsonb_array_elements_text(j->'office_ids') office where exists(select 1 from ezjobs.source_offices where source_id=s.id and office_id=office) on conflict do nothing;
 -- Expand the incoming identity array once; never reparse JSON per existing row.
 update ezjobs.jobs set status='closed',updated_at=now() where source_provider=s.provider and source_board=s.slug and status='open' and id<>all(ids);
 get diagnostics closed=row_count;
 update ezjobs.sources set last_ok_at=p_started_at,last_polled_at=now(),next_poll_at=now()+interval '8 hours',fail_streak=0,empty_observations=0,last_error=null,status=case when n>0 then 'live' else 'empty' end,open_count=n,lease_token=null,lease_expires_at=null where id=s.id;
 insert into ezjobs.ingestion_runs(id,provider,board,started_at,finished_at,status,fetched_count,accepted_count) values(p_run,s.provider,s.slug,p_started_at,now(),'success',p_fetched_count,n);
 return pg_catalog.jsonb_build_object('accepted',n,'closed',closed,'fetched',p_fetched_count);
end $$;
