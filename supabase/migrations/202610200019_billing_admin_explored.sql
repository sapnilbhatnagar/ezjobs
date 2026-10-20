-- Paid access, administrator overview and explored companies (user request 20 October 2026).
-- Stripe is the source of truth for money; these tables mirror what the webhook reports so access
-- checks and the admin portal never call Stripe on the request path. Writes are service-only.
create table ezjobs.admins (email text primary key check (email = lower(email)));
insert into ezjobs.admins values ('sapnilbhatnagar@gmail.com');

create table ezjobs.billing_customers (
 user_id uuid primary key references auth.users on delete cascade,
 stripe_customer_id text not null unique check (stripe_customer_id like 'cus_%'),
 livemode boolean not null,
 created_at timestamptz not null default now()
);

create table ezjobs.subscriptions (
 id text primary key check (id like 'sub_%'),
 user_id uuid not null references auth.users on delete cascade,
 stripe_customer_id text not null,
 plan text not null check (plan in ('weekly','monthly','quarterly')),
 status text not null check (length(status) <= 40),
 amount integer not null check (amount >= 0),
 currency text not null check (length(currency) = 3),
 current_period_end timestamptz,
 cancel_at_period_end boolean not null default false,
 livemode boolean not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index subscriptions_user_period on ezjobs.subscriptions (user_id, current_period_end desc);

create table ezjobs.payments (
 invoice_id text primary key check (invoice_id like 'in_%'),
 user_id uuid not null references auth.users on delete cascade,
 subscription_id text,
 amount_paid integer not null check (amount_paid >= 0),
 discount integer not null default 0 check (discount >= 0),
 currency text not null check (length(currency) = 3),
 paid_at timestamptz not null,
 livemode boolean not null
);
create index payments_user on ezjobs.payments (user_id, paid_at desc);

create table ezjobs.explored (
 user_id uuid primary key references auth.users on delete cascade,
 company_ids text[] not null default '{}' check (cardinality(company_ids) <= 5000),
 updated_at timestamptz not null default now()
);

alter table ezjobs.admins enable row level security;
alter table ezjobs.billing_customers enable row level security;
alter table ezjobs.subscriptions enable row level security;
alter table ezjobs.payments enable row level security;
alter table ezjobs.explored enable row level security;
create policy private_read on ezjobs.subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy private_read on ezjobs.payments for select to authenticated using (user_id = (select auth.uid()));
create policy private_read on ezjobs.explored for select to authenticated using (user_id = (select auth.uid()));
grant all on ezjobs.admins, ezjobs.billing_customers, ezjobs.subscriptions, ezjobs.payments, ezjobs.explored to service_role;

-- An administrator is a confirmed account whose email is listed in ezjobs.admins.
create function ezjobs.is_admin() returns boolean
language sql stable security definer set search_path='' as $$
 select exists (
  select 1 from auth.users u join ezjobs.admins a on a.email = lower(u.email)
  where u.id = auth.uid() and u.email_confirmed_at is not null)
$$;

create function public.ezjobs_entitlement() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid := auth.uid(); s ezjobs.subscriptions; admin boolean;
begin
 if u is null then raise exception using errcode='42501', message='Sign in to check your plan'; end if;
 admin := ezjobs.is_admin();
 select * into s from ezjobs.subscriptions where user_id = u
  order by (status in ('active','trialing')) desc, current_period_end desc nulls last limit 1;
 return pg_catalog.jsonb_build_object(
  'admin', admin,
  'active', admin or coalesce(s.status in ('active','trialing') and s.current_period_end > now(), false),
  'plan', s.plan, 'status', s.status, 'current_period_end', s.current_period_end,
  'cancel_at_period_end', coalesce(s.cancel_at_period_end, false),
  'amount', s.amount, 'currency', s.currency);
end $$;

-- Service-only billing writes, called by the Stripe webhook and checkout API.
create function public.ezjobs_billing_customer(p_user uuid, p_livemode boolean) returns text
language sql stable security definer set search_path='' as $$
 select stripe_customer_id from ezjobs.billing_customers where user_id = p_user and livemode = p_livemode
$$;

create function public.ezjobs_billing_link_customer(p_user uuid, p_customer text, p_livemode boolean) returns void
language sql security definer set search_path='' as $$
 insert into ezjobs.billing_customers (user_id, stripe_customer_id, livemode) values (p_user, p_customer, p_livemode)
 on conflict (user_id) do update set stripe_customer_id = excluded.stripe_customer_id, livemode = excluded.livemode
$$;

create function public.ezjobs_billing_sync_subscription(p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid;
begin
 u := coalesce(nullif(p->>'user_id','')::uuid,
  (select user_id from ezjobs.billing_customers where stripe_customer_id = p->>'customer'));
 if u is null or not exists (select 1 from auth.users where id = u) then
  return pg_catalog.jsonb_build_object('synced', false, 'reason', 'unknown_user');
 end if;
 insert into ezjobs.subscriptions (id, user_id, stripe_customer_id, plan, status, amount, currency,
  current_period_end, cancel_at_period_end, livemode)
 values (p->>'id', u, p->>'customer', p->>'plan', p->>'status', (p->>'amount')::integer, lower(p->>'currency'),
  pg_catalog.to_timestamp((p->>'current_period_end')::double precision), coalesce((p->>'cancel_at_period_end')::boolean, false),
  (p->>'livemode')::boolean)
 on conflict (id) do update set status = excluded.status, plan = excluded.plan, amount = excluded.amount,
  currency = excluded.currency, current_period_end = excluded.current_period_end,
  cancel_at_period_end = excluded.cancel_at_period_end, updated_at = now();
 return pg_catalog.jsonb_build_object('synced', true, 'user_id', u);
end $$;

create function public.ezjobs_billing_record_payment(p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid;
begin
 u := coalesce(nullif(p->>'user_id','')::uuid,
  (select user_id from ezjobs.billing_customers where stripe_customer_id = p->>'customer'));
 if u is null or not exists (select 1 from auth.users where id = u) then
  return pg_catalog.jsonb_build_object('recorded', false, 'reason', 'unknown_user');
 end if;
 insert into ezjobs.payments (invoice_id, user_id, subscription_id, amount_paid, discount, currency, paid_at, livemode)
 values (p->>'id', u, nullif(p->>'subscription',''), (p->>'amount_paid')::integer, coalesce((p->>'discount')::integer, 0),
  lower(p->>'currency'), pg_catalog.to_timestamp((p->>'paid_at')::double precision), (p->>'livemode')::boolean)
 on conflict (invoice_id) do nothing;
 return pg_catalog.jsonb_build_object('recorded', true);
end $$;

-- Administrator overview: every registered account with its latest plan and lifetime payments.
create function public.ezjobs_admin_overview(p_search text default '', p_limit integer default 200, p_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path='' set statement_timeout='8s' as $$
declare rows jsonb; totals jsonb; q text := lower(coalesce(p_search, ''));
begin
 if not ezjobs.is_admin() then raise exception using errcode='42501', message='Administrator access only'; end if;
 if p_limit < 1 or p_limit > 500 or p_offset < 0 or length(q) > 120 then raise exception using errcode='22023', message='Invalid page'; end if;
 select coalesce(pg_catalog.jsonb_agg(r order by r.created_at desc), '[]'::jsonb) into rows from (
  select u.id, u.email, u.created_at, u.last_sign_in_at, u.email_confirmed_at is not null as confirmed,
   s.plan, s.status, s.current_period_end, s.cancel_at_period_end, s.amount, s.currency,
   coalesce(p.total, 0) as paid_total, p.currency as paid_currency, p.last_paid_at, coalesce(p.count, 0) as payments,
   (s.status in ('active','trialing') and s.current_period_end > now()) as active
  from auth.users u
  left join lateral (select * from ezjobs.subscriptions x where x.user_id = u.id
   order by (x.status in ('active','trialing')) desc, x.current_period_end desc nulls last limit 1) s on true
  left join lateral (select sum(amount_paid)::integer as total, max(currency) as currency, max(paid_at) as last_paid_at, count(*)::integer as count
   from ezjobs.payments y where y.user_id = u.id) p on true
  where q = '' or lower(u.email) like '%' || q || '%'
  order by u.created_at desc limit p_limit offset p_offset) r;
 select pg_catalog.jsonb_build_object(
  'users', (select count(*) from auth.users),
  'active', (select count(distinct user_id) from ezjobs.subscriptions where status in ('active','trialing') and current_period_end > now()),
  'revenue', coalesce((select sum(amount_paid) from ezjobs.payments where livemode), 0),
  'test_revenue', coalesce((select sum(amount_paid) from ezjobs.payments where not livemode), 0),
  'by_plan', coalesce((select pg_catalog.jsonb_object_agg(plan, n) from (select plan, count(distinct user_id) n from ezjobs.subscriptions
    where status in ('active','trialing') and current_period_end > now() group by plan) t), '{}'::jsonb)) into totals;
 return pg_catalog.jsonb_build_object('rows', rows, 'totals', totals);
end $$;

create function public.ezjobs_is_admin() returns boolean
language sql stable security invoker set search_path='' as $$ select ezjobs.is_admin() $$;

-- Explored companies: one bounded list per person, mirrored from the guest key ezjobs.explored.
create function public.ezjobs_explored() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid := auth.uid();
begin
 if u is null then raise exception using errcode='42501', message='Sign in to open your workspace'; end if;
 return coalesce((select pg_catalog.to_jsonb(company_ids) from ezjobs.explored where user_id = u), '[]'::jsonb);
end $$;

create function public.ezjobs_set_explored(p_company_ids text[]) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid();
begin
 if u is null then raise exception using errcode='42501', message='Sign in to save explored companies'; end if;
 if p_company_ids is null or cardinality(p_company_ids) > 5000 or pg_catalog.array_position(p_company_ids, null) is not null
  or exists (select 1 from pg_catalog.unnest(p_company_ids) id where length(id) > 200) then
  raise exception using errcode='22023', message='Invalid explored list';
 end if;
 insert into ezjobs.explored (user_id, company_ids) values (u, p_company_ids)
 on conflict (user_id) do update set company_ids = excluded.company_ids, updated_at = now();
 return pg_catalog.jsonb_build_object('count', cardinality(p_company_ids));
end $$;

revoke all on function ezjobs.is_admin(), public.ezjobs_entitlement(), public.ezjobs_billing_customer(uuid, boolean),
 public.ezjobs_billing_link_customer(uuid, text, boolean), public.ezjobs_billing_sync_subscription(jsonb),
 public.ezjobs_billing_record_payment(jsonb), public.ezjobs_admin_overview(text, integer, integer), public.ezjobs_is_admin(),
 public.ezjobs_explored(), public.ezjobs_set_explored(text[]) from public, anon, authenticated;
grant execute on function ezjobs.is_admin(), public.ezjobs_entitlement(), public.ezjobs_admin_overview(text, integer, integer),
 public.ezjobs_is_admin(), public.ezjobs_explored(), public.ezjobs_set_explored(text[]) to authenticated;
grant execute on function ezjobs.is_admin(), public.ezjobs_entitlement(), public.ezjobs_billing_customer(uuid, boolean),
 public.ezjobs_billing_link_customer(uuid, text, boolean), public.ezjobs_billing_sync_subscription(jsonb),
 public.ezjobs_billing_record_payment(jsonb), public.ezjobs_admin_overview(text, integer, integer) to service_role;
