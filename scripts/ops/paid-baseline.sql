-- Count live paid-through accounts only, without returning any member identifiers.
select s.plan, count(distinct s.user_id) active_paid,
 count(distinct s.user_id) filter(where not s.cancel_at_period_end) renewing
from ezjobs.subscriptions s join auth.users u on u.id=s.user_id
where s.livemode and s.current_period_end>now() and s.status='active'
 and not exists(select 1 from ezjobs.admins a where a.email=lower(u.email))
 and exists(select 1 from ezjobs.payments p where p.subscription_id=s.id and p.livemode and p.amount_paid>0)
group by s.plan;
