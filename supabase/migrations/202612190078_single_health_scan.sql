-- Aggregate the 14-day chart and the 21-day totals from the same eligible
-- jobs. Keep health service-only and preserve the bounded scheduler checks.
do $$
declare
 health text := pg_get_functiondef('public.ezjobs_health()'::regprocedure);
 monitor text := pg_get_functiondef('public.ezjobs_admin_monitor()'::regprocedure);
begin
 if strpos(health,'select count(*),count(distinct j.company_id) into roles,employers')=0
    or strpos(health,'where jo.job_id=j.id and ct.enabled and co.enabled);')=0
    or strpos(monitor,'daily as (')=0 or strpos(monitor,'''days'',')=0 then
   raise exception 'Unexpected health definition';
 end if;
 health:=replace(health,'declare roles bigint;', 'declare days jsonb; today date:=(now() at time zone ''utc'')::date; roles bigint;');
 health:=replace(health,'select count(*),count(distinct j.company_id) into roles,employers',
   $q$with eligible as materialized (
     select j.company_id, (j.published_at at time zone 'utc')::date as day, j.posted_precision$q$);
 health:=replace(health,'where jo.job_id=j.id and ct.enabled and co.enabled);',
   $q$where jo.job_id=j.id and ct.enabled and co.enabled)
   ), daily as (
     select day,count(*) filter(where posted_precision<>'unknown') posted,
       count(*) filter(where posted_precision='unknown') spotted from eligible group by day
   )
   select count(*),count(distinct company_id),
     (select jsonb_agg(jsonb_build_object('date',today-i,'posted',coalesce(posted,0),
       'spotted',coalesce(spotted,0)) order by i desc)
      from generate_series(0,13) i left join daily on day=today-i)
   into roles,employers,days from eligible;$q$);
 health:=replace(health,'''checked_at'',now()', '''days'',days,''checked_at'',now()');
 monitor:=regexp_replace(monitor,', daily as \(.*?, retries as \(', ', retries as (');
 monitor:=regexp_replace(monitor,'''days'',.*?''boards'',', '''boards'',');
 if strpos(health,'''days'',days')=0 or strpos(monitor,'daily')>0 or strpos(monitor,'ezjobs.is_admin()')=0 then
   raise exception 'Health rewrite incomplete';
 end if;
 execute health;
 execute monitor;
end $$;
-- Avoid thousands of random office probes when statistics are out of date.
alter function public.ezjobs_health() set enable_nestloop=off;
