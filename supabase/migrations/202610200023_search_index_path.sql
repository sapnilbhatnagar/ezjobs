-- Keep the full-text index usable: the keyword test is two plain predicates instead of a CASE,
-- so plain searches use search_document's GIN index again and intent searches stay on titles.
do $$declare definition text; begin
 select pg_catalog.pg_get_functiondef('ezjobs._eligible(jsonb)'::regprocedure) into definition;
 if position('(case when intent then' in definition)=0 then raise exception 'Unexpected eligible definition'; end if;
 execute replace(definition,
  'and (query='''' or (case when intent then pg_catalog.to_tsvector(''english''::regconfig, j.search_text || '' '' || j.team) @@ tsq else j.search_document @@ tsq end))',
  'and (query='''' or intent or j.search_document @@ tsq) and (query='''' or not intent or pg_catalog.to_tsvector(''english''::regconfig, j.search_text || '' '' || j.team) @@ tsq)');
end $$;
