-- Keep positional GIN search for current openings. Historical company searches
-- can rebuild the identical English vector from the unmodified source fields.
-- The metadata change preserves existing values and does not rewrite the table.
set lock_timeout='1s';

do $$
declare
 target regprocedure;
 body text;
 updated integer:=0;
begin
 if not exists(select from pg_attribute a join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
   where a.attrelid='ezjobs.jobs'::regclass and a.attname='search_document' and a.attgenerated='s'
     and pg_get_expr(d.adbin,d.adrelid)=$expr$to_tsvector('english'::regconfig, ((search_text || ' '::text) || description))$expr$)
 then raise exception 'Unexpected search vector definition'; end if;
 for target in select oid::regprocedure from pg_proc
   where pronamespace='ezjobs'::regnamespace and proname in ('search_jobs','search_catalogue','_eligible')
    and strpos(prosrc,'j.search_document @@')>0
 loop
  body:=pg_get_functiondef(target);
  if target='ezjobs._eligible(jsonb)'::regprocedure then
   if strpos(body,'and k.search_document @@ tsq offset 0')=0
     or strpos(body,'every_age or j.published_at>=now()-interval ''21 days''')=0
   then raise exception 'Unexpected recent search predicate'; end if;
   body:=replace(body,'and k.search_document @@ tsq offset 0',
     'and k.published_at>=now()-interval ''21 days'' and k.search_document @@ tsq offset 0');
  end if;
  execute replace(body,'j.search_document @@',
    $expr$coalesce(j.search_document,pg_catalog.to_tsvector('english'::regconfig,j.search_text||' '||j.description)) @@$expr$);
  updated:=updated+1;
 end loop;
 if updated<>3 then raise exception 'Unexpected search function count'; end if;
end $$;

create function ezjobs.index_job_words() returns trigger
language plpgsql set search_path='' as $$
begin
 -- Two days of slack around the exact 21-day eligibility test.
 new.search_document:=case when new.status='open' and new.published_at>=now()-interval '23 days'
   then pg_catalog.to_tsvector('english'::regconfig,new.search_text||' '||new.description) end;
 return new;
end $$;
revoke all on function ezjobs.index_job_words() from public,anon,authenticated,service_role;

alter table ezjobs.jobs alter column search_document drop expression;
create trigger index_job_words before insert or update of search_document,search_text,description,published_at,status
 on ezjobs.jobs for each row execute function ezjobs.index_job_words();
-- Routine confirmations age the cache out once without touching job history.
create trigger expire_job_words before update of fetched_at on ezjobs.jobs
 for each row when (new.search_document is not null and new.published_at<now()-interval '23 days')
 execute function ezjobs.index_job_words();
