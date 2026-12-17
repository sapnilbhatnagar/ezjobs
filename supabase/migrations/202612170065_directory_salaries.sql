-- The collector stores only confirmed annual GBP ranges. No description or
-- destination URL is added to the public metadata projection.
do $$
declare body text := pg_get_functiondef('public.ezjobs_directory_batch(timestamptz,timestamptz,text)'::regprocedure);
begin
 if strpos(body,'j.posted_precision,j.location_scope,')=0 then raise exception 'Unexpected directory definition'; end if;
 execute replace(body,'j.posted_precision,j.location_scope,',
   'j.posted_precision,j.location_scope,j.salary_min,j.salary_max,j.currency,');
end $$;
