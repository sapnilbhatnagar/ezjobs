begin;
insert into auth.users(id,email,email_confirmed_at) values('10000000-0000-4000-8000-0000000000b1','lifetime@example.invalid',now());
select test_assert(not has_function_privilege('anon','public.ezjobs_lifetime_sold()','execute')
 and not has_function_privilege('authenticated','public.ezjobs_lifetime_sold()','execute'),'The number sold stays private');
select public.ezjobs_billing_sync_subscription('{"id":"sub_before","user_id":"10000000-0000-4000-8000-0000000000b1","customer":"cus_l","plan":"monthly","status":"active","amount":1199,"currency":"gbp","current_period_end":4000000000,"cancel_at_period_end":true,"livemode":true}');
select public.ezjobs_billing_sync_subscription('{"id":"cs_live_1","user_id":"10000000-0000-4000-8000-0000000000b1","customer":"cus_l","plan":"lifetime","status":"active","amount":3900,"currency":"gbp","current_period_end":4922899200,"cancel_at_period_end":true,"livemode":true}');
select test_assert((public.ezjobs_billing_record_payment('{"id":"cs_live_1","user_id":"10000000-0000-4000-8000-0000000000b1","customer":"cus_l","subscription":"cs_live_1","amount_paid":3900,"currency":"gbp","paid_at":1798700000,"livemode":true}')->>'recorded')::boolean,'A lifetime payment is recorded');
select test_assert(public.ezjobs_lifetime_sold()=1,'Each lifetime pass is counted once');
do $$begin
 begin insert into ezjobs.subscriptions(id,user_id,stripe_customer_id,plan,status,amount,currency,livemode) values('cs_live_2','10000000-0000-4000-8000-0000000000b1','cus_l','monthly','active',1,'gbp',true);raise exception 'Expected refusal';exception when check_violation then null;end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-0000000000b1',true);
set local role authenticated;
select test_assert(public.ezjobs_entitlement()->>'plan'='lifetime' and (public.ezjobs_entitlement()->>'active')::boolean,'The lifetime pass opens access and outranks an older pass');
rollback;
