-- The producer may propose drafts but cannot make an editorial decision.
begin;
create table ezjobs.marketing_queue (
  id text primary key check(id ~ '^[a-z0-9-]{3,100}$'),
  created timestamptz not null default now(),
  channel text not null check(channel in ('Reddit','LinkedIn','Outreach','Article')),
  target text not null check(length(target) between 2 and 90),
  destination text not null check(destination ~ '^https://[^[:space:]]{3,450}$'),
  evidence text not null check(evidence ~ '^https://[^[:space:]]{3,450}$'),
  reason text not null check(length(reason) between 10 and 600),
  title text not null check(length(title) between 4 and 300),
  body text not null check(length(body) between 20 and 6000),
  visual jsonb check(pg_column_size(visual)<1200),
  status text not null default 'pending' check(status in ('pending','approved','skipped','published')),
  revision int not null default 0,
  decided timestamptz,
  result text check(result ~ '^https://[^[:space:]]{3,500}$')
);
create table ezjobs.marketing_days (
  day date primary key default (now() at time zone 'utc')::date,
  checked timestamptz not null default now(),
  report jsonb not null check(pg_column_size(report)<12000)
);
alter table ezjobs.marketing_queue enable row level security;
alter table ezjobs.marketing_days enable row level security;
revoke all on ezjobs.marketing_queue,ezjobs.marketing_days from public,anon,authenticated,service_role;

create function public.ezjobs_marketing_propose(p_items jsonb,p_report jsonb default null) returns int
language plpgsql security definer set search_path='' set statement_timeout='3s' as $$
declare inserted int;
begin
  if jsonb_array_length(p_items)>8 then raise exception 'Too many suggestions'; end if;
  insert into ezjobs.marketing_queue(id,channel,target,destination,evidence,reason,title,body,visual)
    select id,channel,target,destination,evidence,reason,title,body,visual
    from jsonb_to_recordset(p_items) as d(id text,channel text,target text,destination text,evidence text,reason text,title text,body text,visual jsonb)
    on conflict(id) do nothing;
  get diagnostics inserted=row_count;
  if p_report is not null then
    insert into ezjobs.marketing_days(report) values(p_report)
    on conflict(day) do update set report=excluded.report,checked=excluded.checked;
    delete from ezjobs.marketing_days where day<current_date-35;
    delete from ezjobs.marketing_queue where created<now()-interval '90 days' and status in ('skipped','pending');
  end if;
  return inserted;
end $$;

create function public.ezjobs_marketing_list() returns jsonb
language sql stable security definer set search_path='' set statement_timeout='3s' as $$
 select jsonb_build_object(
   'items',coalesce((select jsonb_agg(q) from (
     select * from ezjobs.marketing_queue
     where status<>'pending' or created>now()-interval '7 days'
     order by (status='pending') desc,(status='approved') desc,created desc,id limit 80
   ) q),'[]'::jsonb),
   'days',coalesce((select jsonb_agg(d) from (select * from ezjobs.marketing_days order by day desc limit 7) d),'[]'::jsonb)
 )
$$;
create function public.ezjobs_admin_marketing() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if ezjobs.is_admin() is not true then raise insufficient_privilege; end if;
 return public.ezjobs_marketing_list();
end $$;
create function public.ezjobs_admin_marketing_review(p_id text,p_revision int,p_status text,p_title text,p_body text,p_result text default null)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='3s' as $$
declare item ezjobs.marketing_queue;
begin
 if ezjobs.is_admin() is not true then raise insufficient_privilege; end if;
 update ezjobs.marketing_queue set
   status=p_status, revision=revision+1, decided=now(), title=trim(p_title), body=trim(p_body),
   result=case when p_status='published' then nullif(trim(p_result),'') end
 where id=p_id and revision=p_revision and (
    (status='pending' and p_status in ('approved','skipped','pending')) or
    (status='approved' and p_status in ('pending','published','skipped')) or
    (status='skipped' and p_status='pending'))
   and (p_status<>'published' or (title=p_title and body=p_body))
 returning * into item;
 if not found then raise exception 'Refresh to see the latest decision'; end if;
 return to_jsonb(item);
end $$;
revoke all on function public.ezjobs_marketing_propose(jsonb,jsonb),public.ezjobs_marketing_list(),public.ezjobs_admin_marketing(),public.ezjobs_admin_marketing_review(text,int,text,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.ezjobs_marketing_propose(jsonb,jsonb),public.ezjobs_marketing_list() to service_role;
grant execute on function public.ezjobs_admin_marketing(),public.ezjobs_admin_marketing_review(text,int,text,text,text,text) to authenticated;
notify pgrst,'reload schema';
commit;
