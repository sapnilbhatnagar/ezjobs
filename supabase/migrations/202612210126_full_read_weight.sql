-- A board without a stored version is read and parsed in full, which costs the collector several
-- times an unchanged answer. Count it that way, so a large one gets a pass to itself.
do $$
declare body text:=pg_get_functiondef('public.ezjobs_claim_sources(integer,text[])'::regprocedure);
 anchor text:='greatest(1,coalesce(board_total,100)) as weight from ezjobs.sources';
begin
 if strpos(body,anchor)=0 then raise exception 'Unknown feed lease query'; end if;
 execute replace(body,anchor,
  'greatest(1,coalesce(board_total,60))*case when feed_hash is null and feed_etag is null then 4 else 1 end as weight from ezjobs.sources');
end $$;
