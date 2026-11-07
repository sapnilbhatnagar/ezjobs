\o /dev/null
set role anon;
do $$begin
 begin perform public.ezjobs_set_analytics_consent(true,1);raise exception 'Expected anonymous refusal';exception when insufficient_privilege then null;end;
 begin perform public.ezjobs_my_analytics_consent();raise exception 'Expected anonymous read refusal';exception when insufficient_privilege then null;end;
end $$;
reset role;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
set role authenticated;
select public.ezjobs_set_analytics_consent(true,1);
select test_assert((public.ezjobs_my_analytics_consent()->>'accepted')::boolean,'An account can read its own consent');
do $$begin
 begin perform public.ezjobs_analytics_consent('10000000-0000-4000-8000-000000000001');raise exception 'Expected service-only read refusal';exception when insufficient_privilege then null;end;
 begin perform 1 from ezjobs.analytics_consent;raise exception 'Expected direct table read refusal';exception when insufficient_privilege then null;end;
end $$;
reset role;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
set role authenticated;
select test_assert(public.ezjobs_my_analytics_consent() is null,'Another account cannot read the first account consent');
select public.ezjobs_set_analytics_consent(false,1);
reset role;
set role service_role;
select test_assert(public.ezjobs_analytics_consent('10000000-0000-4000-8000-000000000001'),'The webhook may read opted-in consent');
select test_assert(not public.ezjobs_analytics_consent('10000000-0000-4000-8000-000000000002'),'Declined consent stays off for billing events');
select test_assert(not public.ezjobs_analytics_consent('10000000-0000-4000-8000-000000000004'),'Absent consent defaults to off');
reset role;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
set role authenticated;
select public.ezjobs_set_analytics_consent(false,1);
reset role;
select test_assert(not public.ezjobs_analytics_consent('10000000-0000-4000-8000-000000000001'),'Revoking consent stops subsequent billing analytics');
\o
\echo 'Analytics consent ownership, opt-out and service-only checks passed'
