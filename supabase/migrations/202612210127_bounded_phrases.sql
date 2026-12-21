-- Opening thousands of full postings to confirm one quoted phrase takes seconds on the shared
-- database. Every match is checked by title, employer and place. The newest 1,200 are also checked
-- in full, which covers all but the broadest phrases.
do $$
declare body text:=pg_get_functiondef('ezjobs._eligible(jsonb)'::regprocedure);
 anchor text:=$a$k.keywords and ezjobs.search_words(k.search_text,k.description) @@ words
       and (cardinality(phrases)+cardinality(excluded)=0
         or ezjobs.has_phrases(k.search_text||' '||k.description,phrases,excluded)) offset 0$a$;
begin
 if strpos(body,anchor)=0 then raise exception 'Unknown search'; end if;
 execute replace(body,anchor,$b$k.keywords and ezjobs.search_words(k.search_text,k.description) @@ words
       and cardinality(phrases)+cardinality(excluded)=0
     union all
     select r.id from (
       select k.id,k.search_text,k.description,row_number() over(order by k.published_at desc,k.id) as position
       from ezjobs.jobs k where k.keywords and ezjobs.search_words(k.search_text,k.description) @@ words
         and cardinality(phrases)+cardinality(excluded)>0
     ) r where ezjobs.has_phrases(case when r.position<=1200 then r.search_text||' '||r.description else r.search_text end,phrases,excluded)$b$);
end $$;
