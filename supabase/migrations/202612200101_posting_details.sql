-- SmartRecruiters' public posting list omits descriptions. The collector can
-- supplement two current postings from just-confirmed boards per batch.
-- Rotate candidates so an unavailable detail cannot starve the other jobs.
set lock_timeout='2s';
create function public.ezjobs_pending_descriptions(p_sources text[]) returns jsonb
language sql volatile security definer set search_path='' set statement_timeout='2s' as $$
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
   order by random() limit 2
 ) q
$$;

-- A detail request never confirms freshness, modifies posting dates, restores
-- a closure or overwrites content. Recheck identity at write time.
create function public.ezjobs_attach_descriptions(p_rows jsonb) returns integer
language plpgsql security definer set search_path='' set statement_timeout='4s' as $$
declare n int;
begin
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 10
    or octet_length(p_rows::text)>650000
    or (select count(distinct t->>'id') from jsonb_array_elements(p_rows) t)<>jsonb_array_length(p_rows)
    then raise exception 'Invalid description batch'; end if;
 update ezjobs.jobs j set description=d.description,updated_at=now()
 from jsonb_to_recordset(p_rows) as d(id text,title text,source_board text,source_job_id text,
    source_url text,published_at timestamptz,description text)
 where j.id=d.id and j.source_provider='smartrecruiters' and j.title=d.title
   and j.published_at=d.published_at and j.source_board=d.source_board
   and j.source_job_id=d.source_job_id and j.source_url=d.source_url
   and j.source_url='https://jobs.smartrecruiters.com/'||j.source_board||'/'||j.source_job_id
   and j.status='open' and j.professional_role and not j.is_illustrative
   and j.published_at between now()-interval '21 days' and now() and j.posted_precision<>'unknown'
   and j.fetched_at>=now()-interval '3 days' and octet_length(j.description)=0
   and length(btrim(d.description))>=200 and length(d.description)<=60000
   and exists(select 1 from ezjobs.sources s where s.provider=j.source_provider
     and s.slug=j.source_board and s.enabled and s.company_id=j.company_id);
 get diagnostics n=row_count;
 return n;
end $$;
revoke all on function public.ezjobs_pending_descriptions(text[]),public.ezjobs_attach_descriptions(jsonb)
 from public,anon,authenticated;
grant execute on function public.ezjobs_pending_descriptions(text[]),public.ezjobs_attach_descriptions(jsonb)
 to service_role;
