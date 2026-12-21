-- With a selective city estimate PostgreSQL looked up a source for every
-- matching job. Hash the disabled set once, including on small market plans.
-- A null provider or board never matched the old equality predicate.
do $$
declare body text:=pg_get_functiondef('ezjobs._matches(jsonb)'::regprocedure);
 old_filter text:='not exists(select from ezjobs.sources x where x.provider=f.provider and x.slug=f.board and not x.enabled)';
begin
 if strpos(body,old_filter)=0 then raise exception 'Unknown browse filter'; end if;
 execute replace(body,old_filter,'not coalesce((f.provider,f.board) in
       (select x.provider,x.slug from ezjobs.sources x where not x.enabled),false)');
end $$;
