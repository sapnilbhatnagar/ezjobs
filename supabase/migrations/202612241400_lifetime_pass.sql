-- A lifetime pass is one payment through Checkout, so its access row and its payment carry the checkout's id.
-- Everything else about access stays as it is: active until the end of its period, which is a century away.
set lock_timeout='2s';
alter table ezjobs.subscriptions drop constraint subscriptions_id_check, drop constraint subscriptions_plan_check;
alter table ezjobs.subscriptions
 add constraint subscriptions_plan_check check (plan in ('weekly','monthly','quarterly','lifetime')),
 add constraint subscriptions_id_check check (case when plan='lifetime' then id like 'cs\_%' else id like 'sub\_%' end);
alter table ezjobs.payments drop constraint payments_invoice_id_check;
alter table ezjobs.payments add constraint payments_invoice_id_check check (invoice_id like 'in\_%' or invoice_id like 'cs\_%');

create function public.ezjobs_lifetime_sold() returns integer
language sql stable security definer set search_path='' as $$
 select count(*)::integer from ezjobs.subscriptions where plan='lifetime' and livemode
$$;
revoke all on function public.ezjobs_lifetime_sold() from public,anon,authenticated;
grant execute on function public.ezjobs_lifetime_sold() to service_role;
