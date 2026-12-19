-- Aggregate GBP passes without transferring merchant or customer identifiers.
create function public.ezjobs_admin_receipts() returns jsonb
language plpgsql stable security definer set search_path='' set statement_timeout='3s' as $$
declare result jsonb;
begin
 if ezjobs.is_admin() is not true then
   raise exception using errcode='42501',message='Administrator access only';
 end if;
 with receipts as (
   select p.user_id,p.amount_paid,p.discount,p.paid_at,
     to_char(p.paid_at at time zone 'utc','YYYY-MM') as month,
     coalesce(s.plan::text,'Unassigned') as plan
   from ezjobs.payments p join auth.users u on u.id=p.user_id
   left join ezjobs.subscriptions s on s.id=p.subscription_id and s.user_id=p.user_id and s.livemode
   where p.livemode and p.amount_paid>0 and lower(p.currency)='gbp'
     and not exists (select from ezjobs.admins a where a.email=lower(u.email))
 ), summary as (
   select month,plan,count(*) invoices,count(distinct user_id) accounts,
     coalesce(sum(amount_paid),0) gross,coalesce(sum(discount),0) discounts,(max(paid_at) at time zone 'utc') latest
   from receipts
   group by grouping sets ((),(plan),(month),(month,plan))
   having grouping(month)=1 or month>=to_char((now() at time zone 'utc')-interval '11 months','YYYY-MM')
 )
 select jsonb_agg(summary order by month desc nulls first,plan nulls first) into result from summary;
 return result;
end $$;
revoke all on function public.ezjobs_admin_receipts() from public,anon,authenticated;
grant execute on function public.ezjobs_admin_receipts() to authenticated;
