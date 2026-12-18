-- Reuse the filtered first page for every returning visitor, independent of
-- their visit time. Like "since", count dated posts only, by UTC hour.
do $$
declare
 body text := pg_get_functiondef('public.ezjobs_search(jsonb)'::regprocedure);
 needle text := '''posted'',(select jsonb_object_agg(d,qty)';
begin
 if strpos(body,needle)=0 then raise exception 'Unexpected search definition'; end if;
 execute replace(body,needle,$counts$
    'hours',coalesce((select jsonb_object_agg(hour_number,qty) from (
      select floor(extract(epoch from published_at)/3600)::bigint hour_number,count(*) qty
      from eligible where posted_precision<>'unknown' and published_at>=now()-interval '21 days'
      group by 1
    ) h),'{}'::jsonb),
    $counts$||needle);
end $$;
