-- Step two. On the live service jobs_keywords already exists, built concurrently.
set lock_timeout='4s';

update ezjobs.jobs set keywords=true
 where not keywords and status='open' and not is_illustrative and published_at>=now()-interval '23 days';
create index if not exists jobs_keywords on ezjobs.jobs using gin (ezjobs.search_words(search_text,description)) where keywords;
-- Routine statistics would parse thousands of postings again. The default estimate picks this index.
alter index ezjobs.jobs_keywords alter column 1 set statistics 0;

-- What to look up in the index, and which quoted phrases to confirm in the text afterwards.
-- Quotes mean exact words. A hyphen counts as a space, so "machine learning" finds machine-learning.
drop function ezjobs.quoted(text,boolean);
create function ezjobs.search_plan(p_query text,out words tsquery,out phrases text[],out excluded text[])
language plpgsql immutable set search_path='' as $fn$
declare m text; part text; rest text:=p_query;
 -- With "or" between terms no single phrase is required, so all of its words are enough.
 either boolean:=pg_catalog.regexp_replace(p_query,'"[^"]*"',' ','g') ~* '\mor\M';
begin
 phrases:='{}'; excluded:='{}';
 for m in select x[1] from pg_catalog.regexp_matches(p_query,'-?"[^"]*"','g') x loop
  part:=pg_catalog.lower(pg_catalog.btrim(pg_catalog.regexp_replace(pg_catalog.btrim(m,'-"'),'[\s-]+',' ','g')) collate "C");
  continue when pg_catalog.strpos(part,' ')=0;
  if pg_catalog.left(m,1)='-' then
   -- An excluded phrase is checked against the text, never as separate excluded words.
   rest:=pg_catalog.replace(rest,m,' ');
   if not either then excluded:=excluded||part; end if;
  elsif not either then
   rest:=pg_catalog.replace(rest,m,' ');
   phrases:=phrases||part;
  end if;
 end loop;
 words:=pg_catalog.regexp_replace(pg_catalog.websearch_to_tsquery('english'::pg_catalog.regconfig,rest)::text,'<(-|\d+)>','&','g')::pg_catalog.tsquery;
 if phrases<>'{}' then
  words:=words operator(pg_catalog.&&) pg_catalog.plainto_tsquery('english'::pg_catalog.regconfig,pg_catalog.array_to_string(phrases,' '));
 end if;
end $fn$;
create or replace function ezjobs.has_phrases(p_text text,p_all text[],p_none text[]) returns boolean
language sql immutable cost 2000 set search_path='' as $$
 select not exists(select from pg_catalog.unnest(p_all) w where pg_catalog.strpos(t,w collate "C")=0)
    and not exists(select from pg_catalog.unnest(p_none) w where pg_catalog.strpos(t,w collate "C")>0)
 from (select pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(p_text collate "C"),E'\n',' '),'-',' ') t) x
$$;
revoke all on function ezjobs.search_plan(text),ezjobs.has_phrases(text,text[],text[]) from public,anon,authenticated,service_role;

do $$
declare
 body text:=pg_get_functiondef('ezjobs._eligible(jsonb)'::regprocedure);
 a1 text:=$a$tsq := pg_catalog.websearch_to_tsquery('english'::regconfig,query); end if;$a$;
 a2 text:=$a$when every_age or now()-interval '21 days' < timestamptz '2026-11-27 00:00:00+00'
   then coalesce(j.search_document,pg_catalog.to_tsvector('english'::regconfig,j.search_text||' '||j.description)) @@ tsq
   when j.published_at<now()-interval '21 days'$a$;
 a3 text:=$a$k.status='open' and not k.is_illustrative
       and k.published_at >= timestamptz '2026-11-27 00:00:00+00'
       and k.published_at>=now()-interval '21 days' and k.search_document @@ tsq offset 0$a$;
begin
 if not exists(select from pg_index where indexrelid='ezjobs.jobs_keywords'::regclass and indisvalid and indisready)
   then raise exception 'jobs_keywords is not ready'; end if;
 if strpos(body,a1)=0 or strpos(body,a2)=0 or strpos(body,a3)=0 or strpos(body,'tsq tsquery;')=0
   then raise exception 'Unknown search'; end if;
 body:=replace(body,'tsq tsquery;','tsq tsquery; words tsquery; phrases text[]:=''{}''; excluded text[]:=''{}'';');
 body:=replace(body,a1,$b$tsq := pg_catalog.websearch_to_tsquery('english'::regconfig,query);
  select p.words,p.phrases,p.excluded into words,phrases,excluded from ezjobs.search_plan(query) p;
 end if;$b$);
 body:=replace(body,a2,$b$when every_age and not j.keywords
   then pg_catalog.to_tsvector('english'::regconfig,j.search_text||' '||j.description) @@ tsq
   when not every_age and j.published_at<now()-interval '21 days'$b$);
 body:=replace(body,a3,$b$k.keywords and ezjobs.search_words(k.search_text,k.description) @@ words
       and (cardinality(phrases)+cardinality(excluded)=0
         or ezjobs.has_phrases(k.search_text||' '||k.description,phrases,excluded)) offset 0$b$);
 execute body;
end $$;

create or replace function ezjobs.index_job_words() returns trigger language plpgsql set search_path='' as $$
begin
 -- Two days of slack around the exact 21-day eligibility test.
 new.keywords:=new.status='open' and not new.is_illustrative and new.published_at>=now()-interval '23 days';
 new.search_document:=null;
 return new;
end $$;
drop trigger expire_job_words on ezjobs.jobs;
create trigger expire_job_words before update of fetched_at on ezjobs.jobs
 for each row when (new.keywords and new.published_at<now()-interval '23 days')
 execute function ezjobs.index_job_words();

drop index ezjobs.jobs_search_recent;
-- Four reads in two months. Salary sorting ranks the eligible set and never used this index.
drop index ezjobs.jobs_salary;
