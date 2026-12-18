-- Preserve board-level evidence every poll. For unchanged current jobs keep
-- the first confirmation each UTC day and refresh after six hours. A source
-- outage can therefore hide a job up to six hours earlier, never later.
set lock_timeout='2s';
do $$
declare
 signature regprocedure;
 body text;
 needle text := 'published_at>=p_started_at-interval ''21 days''';
 changed integer := 0;
begin
 for signature in select oid::regprocedure from pg_proc
   where pronamespace='public'::regnamespace
   and proname in ('ezjobs_touch_source','ezjobs_reconcile_source')
 loop
   body:=pg_get_functiondef(signature);
   if strpos(body,needle)=0 then raise exception 'Unexpected source function %',signature; end if;
   body:=replace(body,needle,'('||needle||' and fetched_at<=p_started_at-interval ''6 hours'')');
   if strpos(body,'insert into ezjobs.jobs as existing')>0 then
     body:=replace(body,'set title=excluded.title','set fetched_at=excluded.fetched_at,title=excluded.title');
     if strpos(body,'set fetched_at=excluded.fetched_at')=0 then raise exception 'Missing upsert'; end if;
     changed:=changed+1;
   end if;
   execute body;
 end loop;
 if changed<>1 then raise exception 'Expected one source upsert'; end if;
end $$;
