-- One email a week with the new jobs of a search someone asked to follow. The id is random, so it is also the key in
-- the "stop" link of that email.
set lock_timeout='2s';
create table ezjobs.job_alerts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users on delete cascade,
 label text not null check(length(label) between 1 and 160),
 ask text not null check(length(ask) between 1 and 1000),
 search text not null check(search='' or (search like '?%' and length(search)<=600)),
 created_at timestamptz not null default now(),
 sent_at timestamptz,
 unique(user_id,ask)
);
create index job_alerts_due on ezjobs.job_alerts(sent_at nulls first,created_at);
alter table ezjobs.job_alerts enable row level security;
revoke all on ezjobs.job_alerts from public,anon,authenticated;
grant all on ezjobs.job_alerts to service_role;

create function public.ezjobs_job_alerts() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception using errcode='42501',message='Sign in to see your job emails'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'label',a.label,'ask',a.ask,'search',a.search,'created_at',a.created_at,'sent_at',a.sent_at) order by a.created_at)
  from ezjobs.job_alerts a where a.user_id=auth.uid()),'[]'::jsonb);
end $$;

create function public.ezjobs_save_job_alert(p_label text,p_ask text,p_search text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or not exists(select 1 from auth.users where id=u and email_confirmed_at is not null) then
  raise exception using errcode='42501',message='Confirm your email address first'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text,48218));
 if (select count(*) from ezjobs.job_alerts where user_id=u and ask<>p_ask)>=3 then
  raise exception using errcode='PT409',message='You can follow three searches. Stop one under Your data in the account menu'; end if;
 insert into ezjobs.job_alerts(user_id,label,ask,search) values(u,p_label,p_ask,p_search)
 on conflict(user_id,ask) do update set label=excluded.label,search=excluded.search;
 return public.ezjobs_job_alerts();
end $$;

create function public.ezjobs_remove_job_alert(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 delete from ezjobs.job_alerts where id=p_id and user_id=auth.uid();
 return public.ezjobs_job_alerts();
end $$;

-- For the daily run. An hour of slack keeps a weekly email on the same day of the week.
create function public.ezjobs_due_job_alerts(p_limit integer) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(d),'[]'::jsonb) from (
  select a.id,u.email,a.label,a.ask,a.search from ezjobs.job_alerts a join auth.users u on u.id=a.user_id
  where u.email_confirmed_at is not null and (a.sent_at is null or a.sent_at<now()-interval '7 days'+interval '1 hour')
  order by a.sent_at nulls first,a.created_at limit greatest(0,least(p_limit,90))) d
$$;
create function public.ezjobs_sent_job_alerts(p_ids uuid[]) returns integer
language sql security definer set search_path='' as $$
 with done as (update ezjobs.job_alerts set sent_at=now() where id=any(p_ids) returning 1) select count(*)::integer from done
$$;
create function public.ezjobs_stop_job_alert(p_id uuid) returns boolean
language sql security definer set search_path='' as $$
 with gone as (delete from ezjobs.job_alerts where id=p_id returning 1) select exists(select 1 from gone)
$$;
revoke all on function public.ezjobs_job_alerts(),public.ezjobs_save_job_alert(text,text,text),public.ezjobs_remove_job_alert(uuid),
 public.ezjobs_due_job_alerts(integer),public.ezjobs_sent_job_alerts(uuid[]),public.ezjobs_stop_job_alert(uuid) from public,anon,authenticated;
grant execute on function public.ezjobs_job_alerts(),public.ezjobs_save_job_alert(text,text,text),public.ezjobs_remove_job_alert(uuid) to authenticated;
grant execute on function public.ezjobs_due_job_alerts(integer),public.ezjobs_sent_job_alerts(uuid[]),public.ezjobs_stop_job_alert(uuid) to service_role;
