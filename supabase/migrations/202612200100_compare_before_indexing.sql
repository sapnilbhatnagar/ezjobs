-- ON CONFLICT runs BEFORE INSERT triggers even for each unchanged row.
-- Compare first. Keep lease, validation, location, closure and confirmation
-- handling intact. A summary-only read cannot erase verified detail.
set lock_timeout='2s';
do $$
declare
 sig regprocedure:='public.ezjobs_reconcile_source(text,uuid,jsonb,integer,timestamptz,uuid,text,integer,jsonb)'::regprocedure;
 body text:=pg_get_functiondef(sig);
 first_pos int:=strpos(body,' insert into ezjobs.jobs as existing(');
 next_pos int:=strpos(body,' -- Unchanged descriptions keep');
begin
 if first_pos=0 or next_pos<=first_pos or strpos(body,'set fetched_at=excluded.fetched_at')=0
    or strpos(body,'existing.location_scope)')=0 then raise exception 'Unknown reconcile body'; end if;
 execute left(body,first_pos-1)||$merge$
 merge into ezjobs.jobs as e
 using (
   select j.*,coalesce(j.location_scope,'city') as scope,
      (s.provider='smartrecruiters' and j.description='') as summary_only
   from pg_catalog.jsonb_to_recordset(p_jobs) as j(
    id text,title text,team text,department text,workplace text,seniority text,
    salary_min integer,salary_max integer,currency text,location_label text,description text,
    search_text text,source_job_id text,source_url text,published_at timestamptz,
    posted_precision text,location_scope text,keep_text boolean)
 ) as x on e.id=x.id and e.company_id=s.company_id and e.source_provider=s.provider and e.source_board=s.slug
 when matched and (
   (e.title,e.team,e.department,e.workplace,e.seniority,e.salary_min,e.salary_max,e.currency,
    e.location_label,e.search_text,e.source_url,e.published_at,e.posted_precision,e.status,e.location_scope)
   is distinct from
   (x.title,x.team,x.department,x.workplace,x.seniority,x.salary_min,x.salary_max,x.currency,
    x.location_label,x.search_text,x.source_url,case when x.posted_precision='unknown' then e.published_at else x.published_at end,
    x.posted_precision,'open',x.scope)
   or (not coalesce(x.keep_text or x.summary_only,false) and e.description is distinct from x.description)
 ) then update set
   fetched_at=p_started_at,title=x.title,team=x.team,department=x.department,workplace=x.workplace,
   seniority=x.seniority,salary_min=x.salary_min,salary_max=x.salary_max,currency=x.currency,
   location_label=x.location_label,
   description=case when x.keep_text or
     (x.summary_only and (x.title,x.source_job_id,x.source_url,x.published_at,x.location_label)
           is not distinct from (e.title,e.source_job_id,e.source_url,e.published_at,e.location_label))
     then e.description else x.description end,
   search_text=x.search_text,source_url=x.source_url,
   published_at=case when x.posted_precision='unknown' then e.published_at else x.published_at end,
   posted_precision=x.posted_precision,location_scope=x.scope,updated_at=now(),status='open'
 when not matched then insert
   (id,company_id,title,team,department,workplace,seniority,salary_min,salary_max,currency,location_label,
    description,search_text,source_provider,source_board,source_job_id,source_url,published_at,
    posted_precision,fetched_at,status,location_scope)
 values (x.id,s.company_id,x.title,x.team,x.department,x.workplace,x.seniority,x.salary_min,x.salary_max,
    x.currency,x.location_label,x.description,x.search_text,s.provider,s.slug,x.source_job_id,x.source_url,
    x.published_at,x.posted_precision,p_started_at,'open',x.scope);
$merge$||substr(body,next_pos);
end $$;
