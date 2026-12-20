-- Large responses can exhaust Edge resources even when the board count is low.
-- Limit the scheduled batch using the last observed board sizes. Always take
-- the head of the queue, even when it alone exceeds the budget. No lease or
-- delay for skipped boards. Preserve targeted reads and full rollback cadence.
do $$
declare
 body text:=pg_get_functiondef('public.ezjobs_claim_sources(integer,text[])'::regprocedure);
begin
 if strpos(body,'with wanted as (select id from ezjobs.sources')=0 or
    strpos(body,'limit p_limit for update skip locked), claimed as')=0 then
   raise exception 'Unknown feed lease query';
 end if;
 body:=replace(body,'with wanted as (select id from ezjobs.sources',
   'with due as (select id,next_poll_at,greatest(1,coalesce(board_total,100)) as weight from ezjobs.sources');
 execute replace(body,'limit p_limit for update skip locked), claimed as',$sql$
   limit p_limit for update skip locked), wanted as (
     select id from (
       select id,sum(weight) over(order by next_poll_at,id) as running,
         row_number() over(order by next_poll_at,id) as position from due
     ) ranked where p_ids is not null or p_limit<>24 or position=1 or running<=1800
   ), claimed as$sql$);
end $$;
