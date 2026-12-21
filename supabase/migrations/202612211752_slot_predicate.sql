-- PostgREST's safe-update guard requires a predicate even on a singleton.
do $$
declare body text:=pg_get_functiondef('public.ezjobs_bulk_slot(uuid,text)'::regprocedure);
 anchor text:=$a$expires=clock_timestamp()+interval '90 seconds';
 return true;$a$;
begin
 if strpos(body,anchor)=0 then raise exception 'Unknown lease'; end if;
 execute replace(body,anchor,$b$expires=clock_timestamp()+interval '90 seconds' where singleton;
 return found;$b$);
end $$;
