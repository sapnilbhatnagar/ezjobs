begin;
insert into auth.users(id,email,email_confirmed_at) values('10000000-0000-4000-8000-0000000000c1','alerts-one@example.invalid',now()),
 ('10000000-0000-4000-8000-0000000000c2','alerts-two@example.invalid',now()),('10000000-0000-4000-8000-0000000000c3','alerts-new@example.invalid',null);
select test_assert(not has_table_privilege('authenticated','ezjobs.job_alerts','select')
 and not has_function_privilege('authenticated','public.ezjobs_due_job_alerts(integer)','execute')
 and not has_function_privilege('authenticated','public.ezjobs_stop_job_alert(uuid)','execute')
 and not has_function_privilege('anon','public.ezjobs_save_job_alert(text,text,text)','execute'),'Addresses and other people''s searches stay private');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-0000000000c3',true);
set local role authenticated;
do $$begin begin perform public.ezjobs_save_job_alert('Tech jobs','city=world','');raise exception 'Expected refusal';exception when insufficient_privilege then null;end;end $$;
reset role;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-0000000000c1',true);
set local role authenticated;
select public.ezjobs_save_job_alert('Tech jobs','city=world&tech_only=true','');
select test_assert(jsonb_array_length(public.ezjobs_save_job_alert('Tech jobs worldwide','city=world&tech_only=true','?work=Remote'))=1,'The same search is followed once');
select public.ezjobs_save_job_alert('B','city=london','?city=london');
select public.ezjobs_save_job_alert('C','city=paris','?city=paris');
do $$begin begin perform public.ezjobs_save_job_alert('D','city=berlin','?city=berlin');raise exception 'Expected limit';exception when sqlstate 'PT409' then null;end;end $$;
reset role;
select test_assert(jsonb_array_length(public.ezjobs_due_job_alerts(90))=3 and public.ezjobs_due_job_alerts(90)->0->>'email'='alerts-one@example.invalid','A new search is due at once');
select test_assert(public.ezjobs_sent_job_alerts(array(select id from ezjobs.job_alerts where label<>'C'))=2,'Sent searches are marked');
select test_assert(jsonb_array_length(public.ezjobs_due_job_alerts(90))=1,'A sent search waits');
update ezjobs.job_alerts set sent_at=now()-interval '7 days' where label='B';
select test_assert(jsonb_array_length(public.ezjobs_due_job_alerts(90))=2,'It is due again after a week');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-0000000000c2',true);
set local role authenticated;
select test_assert(public.ezjobs_job_alerts()='[]'::jsonb,'Nobody sees another person''s searches');
reset role;
do $$declare v uuid:=(select id from ezjobs.job_alerts where label='B');begin
 perform public.ezjobs_remove_job_alert(v);
 perform test_assert(exists(select 1 from ezjobs.job_alerts where id=v),'Nobody removes another person''s search');
 perform test_assert(public.ezjobs_stop_job_alert(v) and not public.ezjobs_stop_job_alert(v),'The link in the email stops it');
end $$;
delete from auth.users where id='10000000-0000-4000-8000-0000000000c1';
select test_assert(not exists(select 1 from ezjobs.job_alerts),'Deleting the account deletes its searches');
rollback;
