-- Read-only. Upper estimate before the random 0-8 minute delay, retries and manual runs.
with boards as (
  select s.*, case when board_total >=400 then 6 when recent >= now()-interval '1 day' then 16
    when recent >= now()-interval '3 days' then 8
    when recent >= now()-interval '21 days' then 4.8 else 3 end as daily
  from ezjobs.sources s left join (
    select source_provider,source_board,max(published_at) as recent from ezjobs.jobs
    where status='open' and not is_illustrative group by 1,2
  ) j on source_provider=s.provider and source_board=s.slug
  where s.enabled
)
select coalesce(provider,'TOTAL') as provider, count(*) boards, count(distinct company_id) employers,
 sum(daily) planned_reads, round(sum(daily)*100.0/6912,1) as capacity_pct,
 count(*) filter(where next_poll_at<now()-interval '10 minutes') late,
 count(*) filter(where last_ok_at is null or last_ok_at<now()-interval '3 days') stale,
 count(*) filter(where fail_streak>0) failing
from boards group by rollup(provider) order by grouping(provider),2 desc;
