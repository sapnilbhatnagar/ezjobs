begin;
insert into auth.users(id,email,email_confirmed_at) values('10000000-0000-4000-8000-0000000000a1','launch-admin@example.invalid',now()),
 ('10000000-0000-4000-8000-0000000000a2','launch-member@example.invalid',now());
insert into ezjobs.admins(email) values('launch-admin@example.invalid');
insert into ezjobs.launches(id,name,url,status,launch_on) values('sample','Sample site','https://example.com/','scheduled','2027-01-25');
select test_assert(not has_function_privilege('anon','public.ezjobs_admin_launches()','execute')
 and not has_function_privilege('anon','public.ezjobs_admin_launch_save(text,int,text,date,text)','execute')
 and not has_table_privilege('authenticated','ezjobs.launches','select'),'Launch records stay private');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-0000000000a2',true);
set local role authenticated;
do $$begin
 begin perform public.ezjobs_admin_launches();raise exception 'Expected member refusal';exception when insufficient_privilege then null;end;
 begin perform public.ezjobs_admin_launch_save('sample',0,'live',null,'');raise exception 'Expected member refusal';exception when insufficient_privilege then null;end;
end $$;
reset role;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-0000000000a1',true);
set local role authenticated;
select test_assert(public.ezjobs_admin_launches()->0->>'launch_on'='2027-01-25','An admin can read launches');
select test_assert(public.ezjobs_admin_launch_save('sample',0,'live',null,' Published ')->>'note'='Published','An admin can update a launch');
do $$begin
 perform public.ezjobs_admin_launch_save('sample',0,'review',null,'');raise exception 'Expected stale refusal';
exception when raise_exception then if sqlerrm not like 'Refresh%' then raise; end if;
end $$;
reset role;
select test_assert(public.ezjobs_job_page('no-such-role') is null,'An unknown job returns nothing');
rollback;
