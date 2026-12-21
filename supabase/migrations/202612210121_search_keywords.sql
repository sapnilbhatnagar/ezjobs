-- Step one of replacing the stored search vectors, which took more space than the descriptions.
-- The old lookup keeps working. Between this file and 122 the operator fills keywords in small
-- batches and builds jobs_keywords concurrently, so public reads never wait. See the growth plan.
set lock_timeout='4s';

alter table ezjobs.jobs add column keywords boolean not null default false;

-- The true cost of parsing a posting. A low figure would let the planner parse every recent role.
create function ezjobs.search_words(p_search text,p_description text) returns tsvector
language sql immutable parallel safe cost 20000 set search_path='' as
$$ select pg_catalog.to_tsvector('english'::pg_catalog.regconfig,p_search||' '||p_description) $$;

-- Quoted phrases. The index finds postings with all the words, then the text confirms the phrase.
-- Byte-wise lower case keeps this a few times faster than the language-aware form.
create function ezjobs.quoted(p_query text,p_negated boolean) returns text[]
language sql immutable set search_path='' as $$
 select coalesce(pg_catalog.array_agg(pg_catalog.lower(pg_catalog.regexp_replace(pg_catalog.btrim(m[2]),'\s+',' ','g') collate "C")),'{}')
 from pg_catalog.regexp_matches(p_query,'(-?)"([^"]+)"','g') m
 where (m[1]='-')=p_negated and pg_catalog.btrim(m[2]) ~ '\s'
$$;
create function ezjobs.has_phrases(p_text text,p_all text[],p_none text[]) returns boolean
language sql immutable cost 2000 set search_path='' as $$
 select not exists(select from pg_catalog.unnest(p_all) w where pg_catalog.strpos(t,w collate "C")=0)
    and not exists(select from pg_catalog.unnest(p_none) w where pg_catalog.strpos(t,w collate "C")>0)
 from (select pg_catalog.replace(pg_catalog.lower(p_text collate "C"),E'\n',' ') t) x
$$;
revoke all on function ezjobs.search_words(text,text),ezjobs.quoted(text,boolean),ezjobs.has_phrases(text,text[],text[])
 from public,anon,authenticated,service_role;

create or replace function ezjobs.index_job_words() returns trigger language plpgsql set search_path='' as $$
begin
 -- Two days of slack around the exact 21-day eligibility test.
 new.keywords:=new.status='open' and not new.is_illustrative and new.published_at>=now()-interval '23 days';
 new.search_document:=case when new.keywords
   then pg_catalog.to_tsvector('english'::regconfig,new.search_text||' '||new.description) end;
 return new;
end $$;
