-- Keep operator credentials server-side. Only confirmed administrators can
-- request the health summary, aggregate billing and bounded retry list.
create function public.ezjobs_admin_monitor() returns jsonb
language plpgsql stable security definer set search_path='' set statement_timeout='5s' as $$
declare
 today date := (now() at time zone 'utc')::date;
 result jsonb;
begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 with paid as (
   select s.user_id, bool_or(not s.cancel_at_period_end) renewing
   from ezjobs.subscriptions s join auth.users u on u.id=s.user_id
   where s.livemode and s.current_period_end>now() and s.status='active'
    and not exists(select from ezjobs.admins a where a.email=lower(u.email))
    and exists(select from ezjobs.payments p where p.subscription_id=s.id and p.livemode and p.amount_paid>0)
   group by s.user_id
 ), daily as (
   -- Match the health catalogue. Count a multi-office role once.
   select (j.published_at at time zone 'utc')::date as day,
     count(*) filter(where j.posted_precision<>'unknown') posted,
     count(*) filter(where j.posted_precision='unknown') spotted
   from ezjobs.jobs j
   where j.status='open' and not j.is_illustrative and j.fetched_at>=now()-interval '3 days'
    and j.published_at between ((today-13)::timestamp at time zone 'utc') and now()
    and j.source_url like 'https://%'
    and not exists(select from ezjobs.sources s where s.provider=j.source_provider and s.slug=j.source_board and not s.enabled)
    and exists(select from ezjobs.job_offices jo join ezjobs.offices o on o.id=jo.office_id
      join ezjobs.cities ct on ct.id=o.city_id join ezjobs.countries co on co.code=ct.country_code
      where jo.job_id=j.id and ct.enabled and co.enabled)
   group by 1
 ), retries as (
   select c.name,s.provider,s.fail_streak,s.last_ok_at,s.next_poll_at
   from ezjobs.sources s join ezjobs.companies c on c.id=s.company_id
   where s.enabled and s.status='retry' order by s.fail_streak desc,c.name limit 10
 )
 select public.ezjobs_health() || jsonb_build_object(
   'days',(select jsonb_agg(jsonb_build_object('date',today-i,'posted',coalesce(posted,0),'spotted',coalesce(spotted,0)) order by i desc)
           from generate_series(0,13) i left join daily on day=today-i),
   'boards',count(*),
   'stale',count(*) filter(where last_ok_at is null or last_ok_at<now()-interval '12 hours'),
   'retries',coalesce((select jsonb_agg(r) from retries r),'[]'::jsonb),
   'map_loads',coalesce((select loads from ezjobs.map_load_budget where month=to_char(today,'YYYY-MM')),0),
   'registered',(select count(*) from auth.users),
   'joined',(select count(*) from auth.users where created_at>=now()-interval '7 days'),
   'paid',(select count(*) from paid),
   'renewing',(select count(*) from paid where renewing)
 ) into result from ezjobs.sources where enabled;
 return result;
end $$;
revoke all on function public.ezjobs_admin_monitor() from public,anon;
grant execute on function public.ezjobs_admin_monitor() to authenticated;

-- Retire the personal event feed at the source. Keep an empty array for
-- browsers still running the previous admin bundle.
do $$
declare body text := pg_get_functiondef('public.ezjobs_admin_activity(integer)'::regprocedure);
begin
 body:=regexp_replace(body, ', feed as \(.*?\)\s+select pg_catalog.jsonb_build_object\(', E'\n select pg_catalog.jsonb_build_object(');
 body:=regexp_replace(body, '''recent'',.*?''health'',', '''recent'',''[]''::jsonb, ''health'',');
 if strpos(body,'from feed')>0 or strpos(body,'feed as')>0 or strpos(body,'''recent'',''[]''')=0 then
  raise exception 'Unexpected activity definition';
 end if;
 execute body;
end $$;

-- Test invoices and subscriptions do not belong in the production member list.
do $$
declare body text := pg_get_functiondef('public.ezjobs_admin_overview(text,integer,integer)'::regprocedure);
begin
 body:=replace(body,'x.user_id = u.id','x.user_id = u.id and x.livemode');
 body:=replace(body,'y.user_id = u.id','y.user_id = u.id and y.livemode');
 body:=replace(body,'from ezjobs.subscriptions where status','from ezjobs.subscriptions where livemode and status');
 if strpos(body,'and x.livemode')=0 or strpos(body,'and y.livemode')=0 or strpos(body,'where livemode and status')=0 then
  raise exception 'Unexpected member definition';
 end if;
 execute body;
end $$;
