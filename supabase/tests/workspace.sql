\set ON_ERROR_STOP on
\o /dev/null
insert into ezjobs.countries(code,name,enabled) values('GB','United Kingdom',true),('DE','Germany',false);
insert into ezjobs.cities(id,country_code,name,timezone,currency,lat,lng,enabled) values('london','GB','London','Europe/London','GBP',51.5,-.1,true),('berlin','DE','Berlin','Europe/Berlin','EUR',52.5,13.4,false);
insert into ezjobs.companies(id,name,website) values('monzo','Monzo','https://monzo.com');
insert into ezjobs.offices(id,company_id,city_id,lat,lng) values('london-monzo','monzo','london',51.52,-.08),('berlin-monzo','monzo','berlin',52.5,13.4);
insert into ezjobs.jobs(id,company_id,title,team,workplace,salary_min,description,search_text,source_provider,source_board,source_job_id,source_url,published_at,status) values
 ('job-a','monzo','Backend Engineer','Engineering','Remote',90000,'Public source description','monzo backend engineer london','greenhouse','monzo','a','https://job-boards.greenhouse.io/monzo/jobs/a','2026-10-18T10:00:00Z','open'),
 ('job-b','monzo','Product Designer','Design','Hybrid',80000,'Public design description','monzo product designer london','greenhouse','monzo','b','https://job-boards.greenhouse.io/monzo/jobs/b','2026-10-18T09:00:00Z','open'),
 ('job-c','monzo','Closed Engineer','Engineering','Remote',100000,'Closed source description','monzo closed engineer london','greenhouse','monzo','c','https://job-boards.greenhouse.io/monzo/jobs/c','2026-10-18T08:00:00Z','closed'),
 ('job-d','monzo','Berlin Engineer','Engineering','Remote',110000,'Future geography source','monzo engineer berlin','greenhouse','monzo','d','https://job-boards.greenhouse.io/monzo/jobs/d','2026-10-18T11:00:00Z','open');
insert into ezjobs.job_offices(job_id,office_id) values('job-a','london-monzo'),('job-b','london-monzo'),('job-c','london-monzo'),('job-d','berlin-monzo');
insert into auth.users(id,email) values('10000000-0000-4000-8000-000000000001','a@example.invalid'),('10000000-0000-4000-8000-000000000002','b@example.invalid');

set role anon;
select test_assert((ezjobs.search_jobs()->>'total')::int=2,'Only open London roles launch');
select test_assert((ezjobs.search_jobs(p_city=>'berlin')->>'total')::int=0,'Disabled countries/cities do not launch');
select test_assert(jsonb_array_length(ezjobs.search_jobs(p_limit=>1)->'items')=1,'Public result size is bounded');
select test_assert(ezjobs.search_jobs(p_limit=>1)->'next_cursor'->>'id'='job-a','First cursor matches ordered role');
select test_assert(ezjobs.search_jobs(p_before_score=>extract(epoch from '2026-10-18T10:00:00Z'::timestamptz),p_after_id=>'job-a')->'items'->0->>'id'='job-b','Keyset cursor continues without duplicates');
select test_assert((ezjobs.search_jobs(p_query=>'backend')->>'total')::int=1,'Full text search filters roles');
select test_assert((ezjobs.search_jobs(p_team=>'Design',p_workplace=>'Hybrid',p_min_salary=>75000)->>'total')::int=1,'Facet and salary filters compose');
select test_assert((ezjobs.search_jobs(p_west=>0,p_east=>1,p_south=>51,p_north=>52)->>'total')::int=0,'Viewport excludes distant offices');
select test_assert((ezjobs.search_jobs(p_west=>-.2,p_east=>0,p_south=>51,p_north=>52)->>'total')::int=2,'Viewport includes matching offices');
select test_assert(ezjobs.search_jobs(p_sort=>'salary')->'items'->0->>'id'='job-a','Salary order is server-side');
do $$begin
 begin perform ezjobs.search_jobs(p_limit=>1000);raise exception 'Expected bounded query rejection';exception when sqlstate '22023' then null;end;
 begin perform ezjobs.search_jobs(p_west=>0);raise exception 'Expected invalid bounds rejection';exception when sqlstate '22023' then null;end;
 begin perform * from ezjobs.applications;raise exception 'Expected anonymous private read denial';exception when insufficient_privilege then null;end;
 begin perform * from ezjobs.jobs;raise exception 'Expected raw catalogue read denial';exception when insufficient_privilege then null;end;
 begin perform ezjobs.set_saved('job-a');raise exception 'Expected anonymous mutation denial';exception when insufficient_privilege then null;end;
 begin insert into ezjobs.jobs(id,company_id,title,workplace,description,source_provider,source_board,source_job_id,source_url) values('bad','monzo','Bad','Remote','x','greenhouse','monzo','bad','https://example.com');raise exception 'Expected catalogue write denial';exception when insufficient_privilege then null;end;
end $$;
reset role;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
set role authenticated;
select test_assert((ezjobs.set_saved('job-a','top',true,'20000000-0000-4000-8000-000000000001')->>'version')::int=1,'Top pick creates application');
select test_assert((ezjobs.set_saved('job-a','top',true,'20000000-0000-4000-8000-000000000001')->>'version')::int=1,'Same request retries idempotently');
select test_assert((select count(*) from ezjobs.applications)=1,'One application per user/role');
select test_assert((select count(*) from ezjobs.application_events)=1,'Retry creates no duplicate history');
select test_assert((select applied_at is null from ezjobs.applications where job_id='job-a'),'Prioritisation is not submission');
select ezjobs.search_jobs();
select test_assert((select stage='Prioritised' from ezjobs.applications where job_id='job-a'),'Catalogue/source reads do not change stage');
select test_assert((ezjobs.update_application('job-a',1,'{"stage":"Preparing","notes":"My private plan","next_step":"Read source"}','20000000-0000-4000-8000-000000000002')->>'version')::int=2,'Atomic plan update increments version');
select test_assert((ezjobs.update_application('job-a',1,'{"stage":"Preparing","notes":"My private plan","next_step":"Read source"}','20000000-0000-4000-8000-000000000002')->>'version')::int=2,'Versioned retry is idempotent');
do $$begin
 begin perform ezjobs.update_application('job-a',1,'{"notes":"Stale device edit"}','20000000-0000-4000-8000-000000000003');raise exception 'Expected conflict';exception when serialization_failure then null;end;
 begin perform ezjobs.update_application('job-a',2,'{"user_id":"10000000-0000-4000-8000-000000000002"}');raise exception 'Expected ownership patch denial';exception when sqlstate '22023' then null;end;
 begin perform ezjobs.update_application('job-a',2,jsonb_build_object('notes',repeat('x',5001)));raise exception 'Expected note length rejection';exception when sqlstate '22023' then null;end;
 begin perform ezjobs.update_application('job-a',2,'{"stage":"Pretend"}');raise exception 'Expected stage rejection';exception when sqlstate '22023' then null;end;
 begin perform ezjobs.set_saved('job-a','later',true,'20000000-0000-4000-8000-000000000001');raise exception 'Expected idempotency key misuse rejection';exception when sqlstate '22023' then null;end;
 begin insert into ezjobs.applications(user_id,job_id) values('10000000-0000-4000-8000-000000000002','job-b');raise exception 'Expected direct private write denial';exception when insufficient_privilege then null;end;
 begin perform ezjobs._receipt('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','{}');raise exception 'Expected internal helper denial';exception when insufficient_privilege then null;end;
end $$;
select ezjobs.set_saved('job-a','interested',false,'20000000-0000-4000-8000-000000000004');
select test_assert((select not saved and priority='top' from ezjobs.role_preferences where job_id='job-a'),'Unsave preserves independent priority');
select test_assert((select stage='Preparing' and notes='My private plan' and version=2 from ezjobs.applications where job_id='job-a'),'Unsave preserves application work');
select ezjobs.set_saved('job-a','top',true,'20000000-0000-4000-8000-000000000005');
select test_assert((select count(*) from ezjobs.applications)=1,'Re-prioritising never duplicates an application');
select ezjobs.update_application('job-a',2,'{"stage":"Applied","follow_up":"2026-10-25"}','20000000-0000-4000-8000-000000000006');
select test_assert((select stage='Applied' and applied_at is not null and follow_up='2026-10-25' from ezjobs.applications where job_id='job-a'),'Only explicit stage action records Applied');
reset role;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
set role authenticated;
select test_assert((select count(*) from ezjobs.applications)=0,'Another account sees no private applications');
select test_assert((select count(*) from ezjobs.role_preferences)=0,'Another account sees no private preferences');
select test_assert((select count(*) from ezjobs.application_events)=0,'Another account sees no private activity');
do $$begin
 begin perform ezjobs.update_application('job-a',3,'{"notes":"Overwrite another user"}');raise exception 'Expected cross-account mutation denial';exception when no_data_found then null;end;
end $$;
select ezjobs.set_saved('job-a','top',true,'20000000-0000-4000-8000-000000000001');
select test_assert((select count(*) from ezjobs.applications)=1,'Same role/request ID in another account is independent');
reset role;
select test_assert((select count(*) from ezjobs.applications)=2,'Two users have independent application records');
select test_assert((select count(*) from pg_tables where schemaname='ezjobs' and rowsecurity)=11,'Every exposed table has RLS enabled');
\o
\echo 'Database isolation, idempotency, conflict, geography and bounded-query checks passed'
