-- Stripe identifiers stay in the service layer. Limit each explicit check to
-- the five latest recorded positive live invoices for non-staff accounts.
create function public.ezjobs_invoice_checks() returns jsonb
language sql stable security definer set search_path='' set statement_timeout='3s' as $$
 select coalesce(jsonb_agg(r),'[]'::jsonb) from (
   select p.invoice_id,p.amount_paid,p.currency,p.subscription_id,
     s.stripe_customer_id
   from ezjobs.payments p join auth.users u on u.id=p.user_id
   left join ezjobs.subscriptions s on s.id=p.subscription_id and s.user_id=p.user_id and s.livemode
   where p.livemode and p.amount_paid>0
     and not exists(select from ezjobs.admins a where a.email=lower(u.email))
   order by p.paid_at desc,p.invoice_id limit 5
 ) r
$$;
revoke all on function public.ezjobs_invoice_checks() from public,anon,authenticated;
grant execute on function public.ezjobs_invoice_checks() to service_role;
