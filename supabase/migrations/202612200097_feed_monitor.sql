-- Only aggregate dispatch counters. Never expose the project address, any
-- headers, raw receipt bodies or the private request ID in the admin browser.
do $$
declare body text:=pg_get_functiondef('public.ezjobs_admin_monitor()'::regprocedure);
 anchor text:=$sql$'boards',count(*),$sql$;
begin
 if strpos(body,anchor)=0 or strpos(body,'if not ezjobs.is_admin()')=0
  then raise exception 'Unexpected admin monitor'; end if;
 execute replace(body,anchor,$sql$'boards',count(*),
   'collector',(select jsonb_build_object(
     'edge',project_ref is not null,'dispatches',edge_runs,'vercel',fallback_runs,
     'checked',last_edge_status,'last_vercel',last_fallback_at) from ezjobs.feed_route),$sql$);
end $$;
