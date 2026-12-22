-- Readers accept a confirmation from the last three days, or 36 hours for roles past 21 days.
-- Stamping every open job after midnight UTC and again every six hours wrote each row up to four
-- times a day with all its index entries. Those bursts stopped every other read for up to 25 seconds.
-- One stamp each 18 hours is enough. The longest poll is about 12 hours, so an older role is
-- confirmed again within 31. Sources still record every verified read.
set lock_timeout='2s';
do $$
declare
 signature regprocedure;
 body text;
 changed integer := 0;
 needle text := '((published_at>=p_started_at-interval ''21 days'' and fetched_at<=p_started_at-interval ''6 hours'')
          or fetched_at<date_trunc(''day'',p_started_at,''UTC''))';
begin
 for signature in select oid::regprocedure from pg_proc
   where pronamespace='public'::regnamespace
   and proname in ('ezjobs_touch_source','ezjobs_reconcile_source')
 loop
   body:=pg_get_functiondef(signature);
   if strpos(body,needle)=0 then raise exception 'Unexpected source function %',signature; end if;
   execute replace(body,needle,'fetched_at<=p_started_at-interval ''18 hours''');
   changed:=changed+1;
 end loop;
 if changed<>2 then raise exception 'Expected both source functions'; end if;
end $$;
