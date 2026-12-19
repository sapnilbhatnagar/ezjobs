-- Reconcile the complete feed (including existence and disappearance of
-- previously seen postings). Do not allocate a job or an office link for an
-- unseen, already expired role. Validate the full snapshot first. Preserve
-- the two-observation guard, the original fetched count and all saved IDs.
do $$
declare
  fn regprocedure := 'public.ezjobs_reconcile_source(text,uuid,jsonb,integer,timestamptz,uuid,text,integer,jsonb)'::regprocedure;
  body text := pg_get_functiondef(fn);
  anchor text := 'if n=0 and (s.open_count>0';
begin
  if strpos(body,anchor)=0 then raise exception 'Unexpected reconciliation body'; end if;
  execute replace(body,anchor,$patch$
 if exists (select from pg_catalog.jsonb_array_elements(p_jobs) j
            where (j->>'published_at')::timestamptz < p_started_at - interval '21 days') then
   select coalesce(jsonb_agg(rowdata order by ord),'[]'::jsonb),
          coalesce(array_agg(rowdata->>'id'),'{}'::text[])
     into p_jobs,ids
   from pg_catalog.jsonb_array_elements(p_jobs) with ordinality as feed(rowdata,ord)
   where (rowdata->>'published_at')::timestamptz >= p_started_at - interval '21 days'
      or exists (select from ezjobs.jobs j where j.id=rowdata->>'id');
   n:=pg_catalog.cardinality(ids);
 end if;
 $patch$||anchor);
end $$;
