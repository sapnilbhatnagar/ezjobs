\set ON_ERROR_STOP on
\o /dev/null
insert into ezjobs.countries(code,name,enabled) values('GB','United Kingdom',true),('DE','Germany',false) on conflict do nothing;
insert into ezjobs.cities(id,country_code,name,timezone,currency,lat,lng,enabled) values('london','GB','London','Europe/London','GBP',51.5,-.1,true),('berlin','DE','Berlin','Europe/Berlin','EUR',52.5,13.4,false) on conflict do nothing;
insert into ezjobs.companies(id,name,website) values('monzo','Monzo','https://monzo.com') on conflict do nothing;
insert into ezjobs.offices(id,company_id,city_id,lat,lng) values('london-monzo','monzo','london',51.52,-.08),('berlin-monzo','monzo','berlin',52.5,13.4) on conflict do nothing;
insert into ezjobs.jobs(id,company_id,title,team,workplace,salary_min,description,search_text,source_provider,source_board,source_job_id,source_url,published_at,status) values
 ('job-a','monzo','Backend Engineer','Engineering','Remote',90000,'Public source description','monzo backend engineer london','greenhouse','monzo','a','https://job-boards.greenhouse.io/monzo/jobs/a',now()-interval '1 hour','open'),
 ('job-b','monzo','Product Designer','Design','Hybrid',80000,'Public design description','monzo product designer london','greenhouse','monzo','b','https://job-boards.greenhouse.io/monzo/jobs/b',now()-interval '2 hours','open'),
 ('job-c','monzo','Closed Engineer','Engineering','Remote',100000,'Closed source description','monzo closed engineer london','greenhouse','monzo','c','https://job-boards.greenhouse.io/monzo/jobs/c',now()-interval '3 hours','closed'),
 ('job-d','monzo','Berlin Engineer','Engineering','Remote',110000,'Future geography source','monzo engineer berlin','greenhouse','monzo','d','https://job-boards.greenhouse.io/monzo/jobs/d',now()-interval '30 minutes','open');
insert into ezjobs.job_offices(job_id,office_id) values('job-a','london-monzo'),('job-b','london-monzo'),('job-c','london-monzo'),('job-d','berlin-monzo');
select extract(epoch from published_at) as job_a_score from ezjobs.jobs where id='job-a' \gset
insert into auth.users(id,email) values('10000000-0000-4000-8000-000000000001','a@example.invalid'),('10000000-0000-4000-8000-000000000002','b@example.invalid');
-- Berlin went public on 7 December 2026; the fixture hides it again to stand for a hidden city.
update ezjobs.cities set enabled=false where id='berlin';
update ezjobs.countries set enabled=false where code='DE';

-- Visibility can change with the role without disabling an employer or erasing a saved ID.
begin;
update ezjobs.jobs set title='Retail Security Guard' where id='job-a';
select test_assert((select not professional_role and status='open' from ezjobs.jobs where id='job-a'),'Hidden job retains source status');
select test_assert((public.ezjobs_search('{"city":"world"}')->>'total')::int=1,'Other professional roles at this employer remain discoverable');
select test_assert(public.ezjobs_atlas()::text not like '%job-a%' and public.ezjobs_directory_rows(now(),null,null)::text not like '%job-a%','Hidden title stays out of discovery');
select test_assert(jsonb_array_length(public.ezjobs_roles(array['job-a']))=1,'Direct role history is retained');
update ezjobs.jobs set title='Sales Manager' where id='job-a';
select test_assert((public.ezjobs_search('{"city":"world"}')->>'total')::int=2,'Restored professional title returns to search');
rollback;
-- Keep migration-seeded boards out of the fixture lease queue.
update ezjobs.sources set next_poll_at=now()+interval '1 day';

set role anon;
select test_assert(not exists (
 select from (values ('anon'),('authenticated')) roles(r),
 (values ('public.ezjobs_job(text)'),('public.ezjobs_roles(text[])'),('public.ezjobs_search(jsonb)'),('public.ezjobs_map(jsonb)')) functions(f)
 where has_function_privilege(r,f,'EXECUTE')
),'Only the server can request unredacted catalogue data');
select test_assert((ezjobs.search_jobs()->>'total')::int=2,'Only open London roles launch');
select test_assert((ezjobs.search_jobs(p_city=>'berlin')->>'total')::int=0,'Disabled countries/cities do not launch');
select test_assert(jsonb_array_length(ezjobs.search_jobs(p_limit=>1)->'items')=1,'Public result size is bounded');
set role service_role;
select test_assert((public.ezjobs_search('{"city":"world"}')->>'total')::int=2,'Everywhere lists every public city and no hidden one');
select test_assert((public.ezjobs_search('{"city":"country:GB"}')->>'total')::int=2 and (public.ezjobs_search('{"city":"country:DE"}')->>'total')::int=0,'A country lists its public cities only');
select test_assert((public.ezjobs_search('{"city":"world"}')->>'companies')::int=1 and (public.ezjobs_search('{"city":"world"}')->>'today')::int=0,'A search counts its companies, and only dated roles as posted today');
do $$begin
 begin perform public.ezjobs_search(jsonb_build_object('since',now()-interval '40 days'));raise exception 'Expected a since refusal';exception when sqlstate '22023' then null;end;
 begin perform public.ezjobs_search('{"since":"soon"}');raise exception 'Expected a since refusal';exception when sqlstate '22023' then null;end;
end $$;
select test_assert((public.ezjobs_search(jsonb_build_object('since',now()-interval '1 day'))->>'total')::int=0,'Since counts only dated roles posted after the last visit');
select test_assert(public.ezjobs_search('{"facets":true}')#>'{facets,hours}'='{}'::jsonb,'Spotted jobs are absent from hourly counts');
reset role;
update ezjobs.jobs set posted_precision='exact' where id='job-a';
set role service_role;
select test_assert(public.ezjobs_search('{"facets":true,"workplace":"Remote"}')#>'{facets,hours}'
 = jsonb_build_object(floor(:job_a_score/3600)::bigint,1),'New roles use the publication hour with active filters');
select test_assert(public.ezjobs_search('{"facets":true,"workplace":"Hybrid"}')#>'{facets,hours}'='{}'::jsonb,'Excluded roles do not contribute to new counts');
reset role;
update ezjobs.jobs set posted_precision='unknown' where id='job-a';
set role anon;
select test_assert(ezjobs.search_jobs(p_limit=>1)->'next_cursor'->>'id'='job-a','First cursor matches ordered role');
select test_assert(ezjobs.search_jobs(p_before_score=>:job_a_score,p_after_id=>'job-a')->'items'->0->>'id'='job-b','Keyset cursor continues without duplicates');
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
 begin perform ezjobs.update_application('job-a',1,'{"notes":"Stale device edit"}','20000000-0000-4000-8000-000000000003');raise exception 'Expected conflict';exception when sqlstate 'PT409' then null;end;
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
 begin perform ezjobs.update_application('job-a',3,'{"notes":"Overwrite another user"}');raise exception 'Expected cross-account mutation denial';exception when sqlstate 'PT404' then null;end;
end $$;
select ezjobs.set_saved('job-a','top',true,'20000000-0000-4000-8000-000000000001');
select test_assert((select count(*) from ezjobs.applications)=1,'Same role/request ID in another account is independent');
reset role;
select test_assert((select count(*) from ezjobs.applications)=2,'Two users have independent application records');
select test_assert(not exists(select 1 from pg_tables where schemaname='ezjobs' and not rowsecurity),'Every exposed table has RLS enabled');
\o
\echo 'Database isolation, idempotency, conflict, geography and bounded-query checks passed'
\o /dev/null
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
set role authenticated;
select test_assert((public.ezjobs_workspace()->>'total')::integer=1,'Workspace snapshot is account scoped');
select test_assert(public.ezjobs_workspace()->'items'->0->'application'->>'notes'='My private plan','Snapshot returns own notes');
select test_assert(jsonb_array_length(public.ezjobs_workspace(p_limit=>1)->'items')=1,'Workspace snapshot is bounded');
set role service_role;
select test_assert(public.ezjobs_job('job-a')->>'description'='Public source description','Full JD lookup returns source text');
select test_assert(jsonb_array_length(public.ezjobs_roles(array['job-a','job-c','job-d']))=2,'Saved role lookup retains closed roles but excludes disabled geographies');
select test_assert((public.ezjobs_search('{"query":"designer"}')->>'total')::integer=1,'Public wrapper preserves full text search');
select test_assert((public.ezjobs_search('{"roles":["design"]}')->>'total')::integer=1,'Role intent matches job titles');
select test_assert((public.ezjobs_search('{"roles":["product manag"]}')->>'total')::integer=0,'Role intent never matches descriptions');
select test_assert((public.ezjobs_search('{"query":"public"}')->>'total')::integer=2,'Plain keywords still search whole postings');
select test_assert((public.ezjobs_search('{"roles":["engineer"],"query":"public"}')->>'total')::integer=0,'With an intent, keywords match titles, companies and places only');
reset role;
insert into ezjobs.company_sectors(company_id,sector,score) values('monzo','finance',9);
set role service_role;
select test_assert((public.ezjobs_search('{"sector":"finance"}')->>'total')::integer=2,'Sector intent uses company sector tags');
select test_assert((public.ezjobs_search('{"sector":"health"}')->>'total')::integer=0,'Untagged sectors return nothing');
reset role;
select test_assert(ezjobs.refresh_company_sectors()>=0,'Sector tags refresh');
insert into ezjobs.company_sectors(company_id,sector,score) values('monzo','finance',9) on conflict do nothing;
set role service_role;
do $$begin
 begin perform public.ezjobs_search('{"roles":["c++"]}');raise exception 'Expected role validation';exception when sqlstate '22023' then null;end;
 begin perform public.ezjobs_search('{"sector":"unknown"}');raise exception 'Expected sector validation';exception when sqlstate '22023' then null;end;
end $$;
set role authenticated;
select test_assert((public.ezjobs_import_guest('[{"id":"job-b","priority":"top","application":{"stage":"Preparing","notes":"Imported plan"}},{"id":"missing","priority":"top"}]','30000000-0000-4000-8000-000000000001')->>'imported')::integer=1,'Explicit import accepts live roles and skips unknown ones');
select test_assert((public.ezjobs_import_guest('[{"id":"job-b","priority":"top","application":{"stage":"Preparing","notes":"Imported plan"}},{"id":"missing","priority":"top"}]','30000000-0000-4000-8000-000000000001')->>'imported')::integer=1,'Guest import retry is idempotent');
select test_assert((select notes='Imported plan' and stage='Preparing' from ezjobs.applications where job_id='job-b'),'Guest import preserves the explicit plan');
select public.ezjobs_import_guest('[{"id":"job-a","priority":"top","application":{"notes":"Overwrite"}}]','30000000-0000-4000-8000-000000000002');
select test_assert((select notes='My private plan' from ezjobs.applications where job_id='job-a'),'Import cannot overwrite existing account work');
reset role;
select set_config('request.jwt.claim.sub','',false);
set role anon;
do $$begin
 begin perform public.ezjobs_workspace();raise exception 'Expected anonymous snapshot denial';exception when insufficient_privilege then null;end;
 begin perform public.ezjobs_import_guest('[]',gen_random_uuid());raise exception 'Expected anonymous import denial';exception when insufficient_privilege then null;end;
 begin perform ezjobs._job('job-a');raise exception 'Expected internal catalogue helper denial';exception when insufficient_privilege then null;end;
 begin perform public.ezjobs_touch_source('test:source',gen_random_uuid(),repeat('a',64),now(),gen_random_uuid());raise exception 'Expected collection denial';exception when insufficient_privilege then null;end;
end $$;
reset role;
\o
\echo 'Workspace snapshots, explicit imports, public JD and service-only ingestion checks passed'
\o /dev/null
set role service_role;
select test_assert(not exists(select 1 from ezjobs.mutation_receipts where body::text like '%My private plan%'),'Receipts do not store copies of private notes');
insert into ezjobs.sources(id,company_id,provider,slug,provenance) values('test:source','monzo','greenhouse','test-source','Local integration fixture');
insert into ezjobs.source_offices(source_id,office_id) values('test:source','london-monzo');
do $$declare claimed jsonb; lease uuid; result jsonb; begin
 claimed:=public.ezjobs_claim_sources(1);lease:=(claimed->0->>'lease')::uuid;
 perform test_assert(jsonb_array_length(claimed)=1,'Due source is claimed');
 perform test_assert(jsonb_array_length(public.ezjobs_claim_sources(1))=0,'Concurrent claim cannot take a leased source');
 result:=public.ezjobs_reconcile_source('test:source',lease,jsonb_set('[{"id":"greenhouse-integration-123","source_job_id":"123","source_url":"https://job-boards.greenhouse.io/test-source/jobs/123","title":"Senior engineer","team":"Engineering","department":"Technology","workplace":"Remote","seniority":"Senior","location_label":"London","description":"Indexed source description","search_text":"Monzo engineer London","published_at":"2026-10-18T00:00:00Z","posted_precision":"exact","office_ids":["london-monzo"]}]'::jsonb,'{0,published_at}',to_jsonb(now()-interval '1 day')),1,now(),gen_random_uuid());
 perform test_assert((result->>'accepted')::integer=1,'A leased source commits an atomic role snapshot');
 begin perform public.ezjobs_reconcile_source('test:source',lease,'[]',0,now(),gen_random_uuid());raise exception 'Expected lease rejection';exception when sqlstate 'PT409' then null;end;
 update ezjobs.sources set next_poll_at=now() where id='test:source';
 lease:=(public.ezjobs_claim_sources(1)->0->>'lease')::uuid;
 result:=public.ezjobs_reconcile_source('test:source',lease,'[]',0,now(),gen_random_uuid());
 perform test_assert((result->>'awaiting_confirmation')::boolean,'An empty snapshot cannot immediately close a live set');
 perform test_assert((select status='open' from ezjobs.jobs where id='greenhouse-integration-123'),'Role remains open pending empty confirmation');
end $$;
reset role;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
set role authenticated;
select public.ezjobs_set_saved('greenhouse-integration-123','top',true,gen_random_uuid());
select public.ezjobs_update_application('greenhouse-integration-123',1,'{"notes":"First draft"}',gen_random_uuid());
select public.ezjobs_update_application('greenhouse-integration-123',2,'{"notes":"Second draft"}',gen_random_uuid());
select test_assert((select count(*) from ezjobs.application_events where job_id='greenhouse-integration-123' and kind='plan')=1,'Rapid plan edits coalesce activity rather than growing an event per keystroke');
reset role;
set role service_role;
do $$declare lease uuid;result jsonb;begin
 update ezjobs.sources set next_poll_at=now() where id='test:source';lease:=(public.ezjobs_claim_sources(1)->0->>'lease')::uuid;
 result:=public.ezjobs_reconcile_source('test:source',lease,'[]',0,now(),gen_random_uuid());
 perform test_assert((result->>'closed')::integer=1,'A confirmed empty snapshot closes missing roles');
 perform test_assert((select notes='Second draft' from ezjobs.applications where job_id='greenhouse-integration-123'),'Source closure preserves application work');
 update ezjobs.jobs set updated_at=now()-interval '40 days' where id='greenhouse-integration-123';
 perform public.ezjobs_maintain(500);
 perform test_assert(exists(select 1 from ezjobs.jobs where id='greenhouse-integration-123'),'Retention cannot delete a tracked role');
end $$;
select test_assert((public.ezjobs_map()->>'companies')::integer>=1,'The map returns a company aggregate');
select test_assert(jsonb_array_length(public.ezjobs_map()->'items')<=500,'The map marker payload is bounded');
reset role;
\o
\echo 'Source leases, empty confirmation, compact receipts/history and tracked-role retention checks passed'

insert into ezjobs.ingestion_runs(id,provider,board,finished_at,status) values ('90000000-0000-4000-8000-000000000001','greenhouse','old-audit',now()-interval '31 days','success'),('90000000-0000-4000-8000-000000000002','greenhouse','recent-audit',now(),'success');
select public.ezjobs_maintain(500);
select test_assert(not exists(select 1 from ezjobs.ingestion_runs where id='90000000-0000-4000-8000-000000000001'),'Old operational history is removed');
select test_assert(exists(select 1 from ezjobs.ingestion_runs where id='90000000-0000-4000-8000-000000000002'),'Recent operational history is retained');
\echo 'Bounded operational retention checks passed'

insert into ezjobs.sources(id,company_id,provider,slug,provenance) values('test:incremental','monzo','greenhouse','test-incremental','Local integration fixture');
insert into ezjobs.source_offices(source_id,office_id) values('test:incremental','london-monzo');
do $$declare lease uuid; snapshot jsonb:='[{"id":"greenhouse-incremental-123","source_job_id":"123","source_url":"https://job-boards.greenhouse.io/test-incremental/jobs/123","title":"Engineer","team":"Engineering","department":"Technology","workplace":"Remote","seniority":"Senior","location_label":"London","description":"Unchanged employer content","search_text":"Monzo engineer London","published_at":"2026-10-18T00:00:00Z","posted_precision":"exact","office_ids":["london-monzo"]}]'; previous timestamptz;begin
 snapshot:=jsonb_set(snapshot,'{0,published_at}',to_jsonb(now()-interval '1 day'));
 lease:=(public.ezjobs_claim_sources(1)->0->>'lease')::uuid;
 perform public.ezjobs_reconcile_source('test:incremental',lease,snapshot,1,now(),gen_random_uuid());
 update ezjobs.jobs set updated_at=now()-interval '1 day',fetched_at=now()-interval '18 hours' where id='greenhouse-incremental-123' returning updated_at into previous;
 insert into ezjobs.job_offices(job_id,office_id) values('greenhouse-incremental-123','berlin-monzo');
 update ezjobs.sources set next_poll_at=now() where id='test:incremental';lease:=(public.ezjobs_claim_sources(1)->0->>'lease')::uuid;
 perform public.ezjobs_reconcile_source('test:incremental',lease,snapshot,1,now(),gen_random_uuid());
 perform test_assert((select updated_at=previous and fetched_at=now() from ezjobs.jobs where id='greenhouse-incremental-123'),'Unchanged source content only refreshes freshness evidence');
 perform test_assert(not exists(select 1 from ezjobs.job_offices where job_id='greenhouse-incremental-123' and office_id='berlin-monzo'),'Removed locations cannot remain attached to a role');
 previous:=now()-interval '17 hours';
 update ezjobs.jobs set fetched_at=previous where id='greenhouse-incremental-123';
 update ezjobs.sources set next_poll_at=now() where id='test:incremental';lease:=(public.ezjobs_claim_sources(1)->0->>'lease')::uuid;
 perform public.ezjobs_reconcile_source('test:incremental',lease,snapshot,1,now(),gen_random_uuid());
 perform test_assert((select fetched_at=previous from ezjobs.jobs where id='greenhouse-incremental-123'),'Recent identical snapshots skip job rewrites');
 snapshot:=jsonb_set(snapshot,'{0,source_url}','"https://careers.monzo.com/new-posting/123"');
 update ezjobs.sources set next_poll_at=now() where id='test:incremental';lease:=(public.ezjobs_claim_sources(1)->0->>'lease')::uuid;
 perform public.ezjobs_reconcile_source('test:incremental',lease,snapshot,1,now(),gen_random_uuid());
 perform test_assert((select fetched_at=now() and source_url='https://careers.monzo.com/new-posting/123' from ezjobs.jobs where id='greenhouse-incremental-123'),'Changed jobs refresh immediately');
end $$;
\echo 'Incremental source content, current office assignment and apply URL checks passed'

-- Older roles (7 December 2026): sent without text and marked keep_text, they keep what is stored.
do $$declare lease uuid; snapshot jsonb:='[{"id":"greenhouse-incremental-123","source_job_id":"123","source_url":"https://careers.monzo.com/new-posting/123","title":"Engineer","team":"Engineering","department":"Technology","workplace":"Remote","seniority":"Senior","location_label":"London","description":"","keep_text":true,"search_text":"Monzo engineer London","published_at":"2026-10-18T00:00:00Z","posted_precision":"exact","office_ids":["london-monzo"]},{"id":"greenhouse-incremental-old","source_job_id":"old","source_url":"https://careers.monzo.com/old","title":"Analyst","team":"Operations","department":"","workplace":"Remote","seniority":"Not stated","location_label":"London","description":"","keep_text":true,"search_text":"Monzo analyst London","published_at":"2026-10-01T00:00:00Z","posted_precision":"exact","office_ids":["london-monzo"]}]';begin
 snapshot:=jsonb_set(snapshot,'{0,published_at}',to_jsonb(now()-interval '30 days'));
 snapshot:=jsonb_set(snapshot,'{1,published_at}',to_jsonb(now()-interval '22 days'));
 update ezjobs.sources set next_poll_at=now() where id='test:incremental';lease:=(public.ezjobs_claim_sources(1)->0->>'lease')::uuid;
 perform public.ezjobs_reconcile_source('test:incremental',lease,snapshot,2,now(),gen_random_uuid());
 perform test_assert((select description='Unchanged employer content' and status='open' from ezjobs.jobs where id='greenhouse-incremental-123'),'An older role retains identity and stored text');
 perform test_assert(not exists(select from ezjobs.jobs where id='greenhouse-incremental-old'),'Unseen expired roles allocate no storage');
 perform test_assert((select open_count=1 from ezjobs.sources where id='test:incremental'),'Stored counts exclude unseen expired jobs');
 update ezjobs.jobs set published_at=now()-interval '1 day' where id='greenhouse-incremental-123';
end $$;
\echo 'Older roles keep stored text checks passed'

insert into ezjobs.application_events(user_id,job_id,kind,description,request_id) select '10000000-0000-4000-8000-000000000001','job-a','stage','Export pagination fixture',gen_random_uuid() from generate_series(1,120);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
set role authenticated;
select test_assert((public.ezjobs_export_page('applications')->'items'->0->>'notes') is not null,'Export includes the owner application plans');
select test_assert(not exists(select 1 from jsonb_array_elements(public.ezjobs_export_page('applications')->'items') e where e ? 'user_id'),'Export omits internal owner IDs from each row');
select test_assert((public.ezjobs_export_page('applications',p_limit=>1)->>'next_cursor') is not null,'Export uses bounded keyset pages');
select test_assert((public.ezjobs_export_page('preferences')->'items'->0->'role'->>'source_url') like 'https://%','Export includes readable employer context');
do $$declare first_page jsonb; second_page jsonb;begin
 first_page:=public.ezjobs_export_page('activity',p_limit=>100);second_page:=public.ezjobs_export_page('activity',first_page->>'next_cursor',100);
 perform test_assert(jsonb_array_length(first_page->'items')=100 and first_page->>'next_cursor' is not null,'Activity export is paginated beyond the workspace history limit');
 perform test_assert(jsonb_array_length(first_page->'items')+jsonb_array_length(second_page->'items')=(select count(*) from ezjobs.application_events),'Activity export includes complete owner history across pages');
end $$;
do $$begin
 begin perform public.ezjobs_health();raise exception 'Expected operator health denial';exception when insufficient_privilege then null;end;
 begin perform public.ezjobs_export_page('applications',p_limit=>null);raise exception 'Expected null limit denial';exception when invalid_parameter_value then null;end;
end $$;
reset role;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
set role authenticated;
select test_assert(jsonb_array_length(public.ezjobs_export_page('applications')->'items')=1 and public.ezjobs_export_page('applications')->'items'->0->>'notes'='','Another account exports only its own blank plan');
select test_assert(jsonb_array_length(public.ezjobs_export_page('activity')->'items')=1,'Another account exports only its own activity');
reset role;
select set_config('request.jwt.claim.sub','',false);
set role anon;
do $$begin
 begin perform public.ezjobs_export_page('applications');raise exception 'Expected anonymous export denial';exception when insufficient_privilege then null;end;
 begin perform public.ezjobs_health();raise exception 'Expected anonymous health denial';exception when insufficient_privilege then null;end;
end $$;
reset role;
set role service_role;
select test_assert((select jsonb_array_length(h->'days')=14 and
 (h->'days'->13->>'date')::date=(now() at time zone 'utc')::date and
 (select sum((d->>'posted')::int+(d->>'spotted')::int) from jsonb_array_elements(h->'days') d)
   <= (h->'catalogue'->>'fresh_roles')::int from public.ezjobs_health() h),'Health chart covers 14 UTC dates within the eligible catalogue');
select test_assert(public.ezjobs_health()->'catalogue'->>'fresh_roles' is not null,'Operator health works without hosted cron extensions');
reset role;
\echo 'Owner export pagination/isolation and service-only health checks passed'

-- Display positions cannot become false street-proximity evidence.
do $$declare job text; company text; normal jsonb; located jsonb;begin
 select id,company_id into job,company from ezjobs.jobs where status='open' and not is_illustrative and fetched_at>=now()-interval '3 days' limit 1;
 if job is null then raise exception 'Missing fresh fixture role'; end if;
 insert into ezjobs.offices(id,company_id,city_id,area,lat,lng,location_precision,source_reference) values('test-city-display',company,'london','London',51.55,-0.2,'city','City-wide display position, not office evidence');
 insert into ezjobs.job_offices(job_id,office_id) values(job,'test-city-display');
 normal:=public.ezjobs_map('{"city":"london","west":-0.201,"east":-0.199,"south":51.549,"north":51.551}');
 perform test_assert(jsonb_array_length(normal->'items')=1,'Viewport map retains city-wide display positions');
 located:=public.ezjobs_map('{"city":"london","west":-0.201,"east":-0.199,"south":51.549,"north":51.551,"located_only":true}');
 perform test_assert(jsonb_array_length(located->'items')=0,'Explicit area map excludes city-only display positions');
 located:=public.ezjobs_search('{"city":"london","west":-0.201,"east":-0.199,"south":51.549,"north":51.551,"located_only":true}');
 perform test_assert((located->>'total')::integer=0,'Area job results cannot infer proximity from city-only display layout');
end $$;
\echo 'Geographic display versus actual area evidence checks passed'

-- Tracker removal and personal order (migration 018).
reset role;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
set role authenticated;
select ezjobs.set_saved('job-b','top',true,'30000000-0000-4000-8000-000000000001');
select test_assert(exists(select 1 from ezjobs.applications where job_id='job-b'),'Top pick creates the tracked application');
select test_assert((public.ezjobs_set_tracker_order(array['job-b','job-a'])->>'count')::int=2,'Tracker order saves in one request');
select test_assert(public.ezjobs_tracker_order()=jsonb_build_array('job-b','job-a'),'Tracker order reads back');
do $$begin
 begin perform public.ezjobs_set_tracker_order(array['job-a','job-a']);raise exception 'Expected duplicate order rejection';exception when sqlstate '22023' then null;end;
end $$;
select test_assert((public.ezjobs_remove_application('job-b','30000000-0000-4000-8000-000000000002')->>'removed')::boolean,'Removal deletes the application');
select test_assert((public.ezjobs_remove_application('job-b','30000000-0000-4000-8000-000000000002')->>'removed')::boolean,'Removal retries idempotently');
select test_assert(not exists(select 1 from ezjobs.applications where job_id='job-b'),'No application remains after removal');
select test_assert((select priority from ezjobs.role_preferences where job_id='job-b')='interested','Removed Top pick is lowered to Interested and stays saved');
select test_assert(public.ezjobs_tracker_order()=jsonb_build_array('job-a'),'Removed role leaves the tracker order');
select ezjobs.set_saved('job-b','top',true);
select ezjobs.set_saved('job-b','later',true);
select ezjobs.set_saved('job-b','later',false);
select test_assert(exists(select 1 from ezjobs.applications where job_id='job-b'),'Unsave preserves an application');
select test_assert((public.ezjobs_remove_application('job-b',gen_random_uuid())->>'removed')::boolean,'Remove after unsaving');
select test_assert((select saved and priority='interested' from ezjobs.role_preferences where job_id='job-b'),'Restore the unsaved role as Interested');
select ezjobs.set_saved('job-b','later',true);
select test_assert(not (public.ezjobs_remove_application('job-b',gen_random_uuid())->>'removed')::boolean,'Missing application is a no-op');
select test_assert((select priority='later' from ezjobs.role_preferences where job_id='job-b'),'No-op leaves current priority alone');
reset role;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
set role authenticated;
select test_assert(public.ezjobs_tracker_order()='[]'::jsonb,'Tracker order is private to each person');
reset role;
\echo 'Tracker removal and order checks passed'

-- Billing, admin overview and explored companies (migration 019).
insert into auth.users(id,email,email_confirmed_at) values('10000000-0000-4000-8000-000000000003','sapnilbhatnagar@gmail.com',now());
reset role;
select test_assert((public.ezjobs_billing_sync_subscription(jsonb_build_object('id','sub_test1','user_id','10000000-0000-4000-8000-000000000001','customer','cus_test1','plan','monthly','status','active','amount',1199,'currency','gbp','current_period_end',extract(epoch from now()+interval '30 days'),'livemode',false))->>'synced')::boolean,'Webhook subscription sync stores the plan');
select test_assert((public.ezjobs_billing_sync_subscription(jsonb_build_object('id','sub_test1','user_id','10000000-0000-4000-8000-000000000001','customer','cus_test1','plan','monthly','status','active','amount',1199,'currency','gbp','current_period_end',extract(epoch from now()+interval '30 days'),'cancel_at_period_end',true,'livemode',false))->>'synced')::boolean,'Subscription sync is an idempotent upsert');
select public.ezjobs_billing_link_customer('10000000-0000-4000-8000-000000000001','cus_test1',false);
select test_assert((public.ezjobs_billing_record_payment(jsonb_build_object('id','in_test1','customer','cus_test1','subscription','sub_test1','amount_paid',959,'discount',240,'currency','gbp','paid_at',extract(epoch from now()),'livemode',false))->>'recorded')::boolean,'Payments resolve the member from the Stripe customer');
select public.ezjobs_billing_record_payment(jsonb_build_object('id','in_test1','customer','cus_test1','amount_paid',959,'currency','gbp','paid_at',extract(epoch from now()),'livemode',false));
select test_assert(public.ezjobs_invoice_checks()='[]'::jsonb,'Test mode invoices never enter live checks');
select test_assert((select count(*) from ezjobs.payments)=1,'Replayed invoice events are not double counted');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
set role authenticated;
select test_assert((public.ezjobs_entitlement()->>'active')::boolean and public.ezjobs_entitlement()->>'plan'='monthly','A paying member has full access');
select test_assert((public.ezjobs_entitlement()->>'cancel_at_period_end')::boolean,'Cancellation at period end is reported');
do $$begin
 begin perform public.ezjobs_admin_set_preview(true);raise exception 'Expected preview refusal';exception when sqlstate '42501' then null;end;
 begin perform public.ezjobs_admin_monitor();raise exception 'Expected admin refusal';exception when sqlstate '42501' then null;end;
 begin perform public.ezjobs_admin_overview();raise exception 'Expected admin refusal';exception when sqlstate '42501' then null;end;
 begin perform public.ezjobs_billing_sync_subscription('{}'::jsonb);raise exception 'Expected service-only refusal';exception when insufficient_privilege then null;end;
end $$;
select test_assert((public.ezjobs_set_explored(array['monzo','beam'])->>'count')::int=2,'Explored companies save');
select test_assert(public.ezjobs_explored()=jsonb_build_array('monzo','beam'),'Explored companies read back');
reset role;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
set role authenticated;
select test_assert(not (public.ezjobs_entitlement()->>'active')::boolean,'A member without a plan is on Free');
select test_assert(public.ezjobs_explored()='[]'::jsonb,'Explored companies are private');
reset role;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',false);
set role authenticated;
select test_assert((public.ezjobs_entitlement()->>'admin')::boolean and (public.ezjobs_entitlement()->>'active')::boolean,'The administrator has full access');
select test_assert((public.ezjobs_admin_overview()->'totals'->>'active')::int=0,'Admin overview excludes test subscriptions');
select test_assert((public.ezjobs_admin_set_preview(true)->>'preview_free')::boolean,'An administrator can switch to the Free view');
select test_assert(not (public.ezjobs_entitlement()->>'active')::boolean and (public.ezjobs_entitlement()->>'admin')::boolean,'Free view keeps the admin portal but removes full access');
select public.ezjobs_admin_set_preview(false);
select test_assert((public.ezjobs_entitlement()->>'active')::boolean,'Full access returns when the preview is switched off');
select test_assert((public.ezjobs_admin_overview()->'totals'->>'test_revenue')::int=959,'Admin overview separates test revenue');
select test_assert((select r->>'plan' is null and r->>'payments'='0' from jsonb_array_elements(public.ezjobs_admin_overview('a@example')->'rows') r),'Member search excludes test invoices and plans');
reset role;
\echo 'Billing, admin and explored checks passed'

-- Fresh roles, posting windows, the feed pulse and unchanged boards (migration 026).
\o /dev/null
reset role;
insert into ezjobs.jobs(id,company_id,title,team,workplace,description,search_text,source_provider,source_board,source_job_id,source_url,published_at,posted_precision,status) values
 ('job-old','monzo','Veteran Engineer','Engineering','Remote','Long open role','monzo veteran engineer london','greenhouse','monzo','old','https://job-boards.greenhouse.io/monzo/jobs/old',now()-interval '30 days','exact','open'),
 ('job-week','monzo','Weekly Analyst','Operations','Remote','Recent role','monzo weekly analyst london','greenhouse','monzo','week','https://job-boards.greenhouse.io/monzo/jobs/week',now()-interval '5 days','exact','open');
insert into ezjobs.job_offices(job_id,office_id) values('job-old','london-monzo'),('job-week','london-monzo');
select test_assert(ezjobs._job('job-a')->'company'->>'careers_url' like 'https://job-boards.greenhouse.io/%','Role payloads carry the employer job portal');
set role service_role;
select test_assert((public.ezjobs_search('{"query":"veteran"}')->>'total')::integer=0,'Older roles without confirmed source and text stay out of discovery');
select test_assert((public.ezjobs_search('{"query":"weekly"}')->>'total')::integer=1,'Roles from the last three weeks are shown');
select test_assert((public.ezjobs_search('{"company":"monzo","query":"veteran","include_older":true}')->>'total')::integer=1,'Company keyword searches still include historical roles when requested');
select test_assert((public.ezjobs_search('{"query":"veteran","include_older":true}')->>'total')::integer=0,'Older roles never reach discovery without a company');
select test_assert((public.ezjobs_search('{"company":"monzo","include_older":true}')->>'total')::integer=(public.ezjobs_search('{"company":"monzo"}')->>'total')::integer+1,'A company sheet asks for every open role, older ones included');
select test_assert((public.ezjobs_search('{"company":"monzo","include_older":true}')->'company_summary'->>'open')::integer=(public.ezjobs_search('{"company":"monzo","include_older":true}')->>'total')::integer,'The company summary counts every open role');
select test_assert((public.ezjobs_search('{"company":"monzo"}')->'company_summary'->>'fresh')::integer=(public.ezjobs_search('{"company":"monzo"}')->>'total')::integer,'The company summary counts fresh roles');
select test_assert(public.ezjobs_search('{}')->'company_summary'='null'::jsonb,'Discovery pages carry no company summary');
select test_assert((public.ezjobs_search('{"query":"weekly","posted_days":3}')->>'total')::integer=0,'A narrower posting window excludes older roles');
select test_assert((public.ezjobs_search('{"query":"weekly","posted_days":7}')->>'total')::integer=1,'The seven day window includes them');
select test_assert((public.ezjobs_search('{"query":"weekly","posted_days":14}')->>'total')::integer=1,'The fourteen day window is offered');
do $$begin
 begin perform public.ezjobs_search('{"posted_days":31}');raise exception 'Expected posting window validation';exception when sqlstate '22023' then null;end;
end $$;
set role anon;
select test_assert((public.ezjobs_pulse('london')->>'fresh_roles')::integer>=2 and jsonb_typeof(public.ezjobs_pulse('london')->'recent')='array' and (public.ezjobs_pulse('london')->>'version')::bigint>0,'The feed pulse counts fresh roles, versions changes and lists recent arrivals');
reset role;
set role service_role;
do $$declare claimed jsonb; lease uuid; fingerprint text:=repeat('b',64); snapshot jsonb;begin
 update ezjobs.sources set next_poll_at=now()+interval '1 day' where id<>'test:incremental';
 update ezjobs.sources set next_poll_at=now() where id='test:incremental';
 select jsonb_agg(jsonb_build_object('id',id,'source_job_id',source_job_id,'source_url',source_url,'title',title,'team',team,'department',department,'workplace',workplace,'seniority',seniority,'location_label',location_label,'description',description,'search_text',search_text,'published_at',published_at,'posted_precision',posted_precision,'office_ids',jsonb_build_array('london-monzo'))) into snapshot from ezjobs.jobs where source_board='test-incremental' and status='open';
 claimed:=public.ezjobs_claim_sources(1);lease:=(claimed->0->>'lease')::uuid;
 perform test_assert(claimed->0->>'id'='test:incremental','The due board is claimed');
 perform public.ezjobs_reconcile_source('test:incremental',lease,snapshot,1,now(),gen_random_uuid(),fingerprint,4,'[{"place":"New York","count":3}]');
 perform test_assert((select feed_hash=fingerprint and next_poll_at>now()+interval '50 minutes' and board_total=4 from ezjobs.sources where id='test:incremental'),'A full snapshot stores its fingerprint, board total and an activity based next read');
 update ezjobs.sources set next_poll_at=now() where id='test:incremental';
 claimed:=public.ezjobs_claim_sources(1);lease:=(claimed->0->>'lease')::uuid;
 perform test_assert(claimed->0->>'feed_hash'=fingerprint,'Claims carry the last fingerprint');
 begin perform public.ezjobs_touch_source('test:incremental',lease,repeat('c',64),now(),gen_random_uuid());raise exception 'Expected a changed board to need a full snapshot';exception when sqlstate 'PT409' then null;end;
 perform test_assert((public.ezjobs_touch_source('test:incremental',lease,fingerprint,now(),gen_random_uuid())->>'unchanged')::boolean,'An unchanged board is confirmed without a snapshot');
 perform test_assert((select lease_token is null and next_poll_at>now() from ezjobs.sources where id='test:incremental'),'Confirming releases the lease and schedules the next read');
 update ezjobs.jobs set published_at=now()-interval '30 days', fetched_at=now()-interval '17 hours'
   where source_board='test-incremental' and status='open';
 update ezjobs.sources set status='retry',next_poll_at=now() where id='test:incremental';
 claimed:=public.ezjobs_claim_sources(1);lease:=(claimed->0->>'lease')::uuid;
 perform public.ezjobs_touch_source('test:incremental',lease,fingerprint,now(),gen_random_uuid());
 perform test_assert((select bool_and(fetched_at=now()-interval '17 hours') from ezjobs.jobs
   where source_board='test-incremental' and status='open'),'Historical confirmations skip rewrites within 18 hours');
 perform test_assert((select status='live' from ezjobs.sources where id='test:incremental'),'A confirmed board is no longer failing');
 delete from ezjobs.source_offices where source_id='test:incremental' and office_id='london-monzo';
 insert into ezjobs.source_offices(source_id,office_id) values('test:incremental','london-monzo');
 perform test_assert((select feed_hash is null from ezjobs.sources where id='test:incremental'),'Changing a board''s offices forgets its fingerprint');
end $$;
reset role;
set role service_role;
select test_assert((public.ezjobs_search('{"company":"monzo","include_older":true}')->'company_summary'->'places'->0->>'place')='New York' and (public.ezjobs_search('{"company":"monzo","include_older":true}')->'company_summary'->>'board_total')::integer>=4,'The company summary lists the board total and where else it hires');
reset role;
\o
\echo 'Fresh role window, posting filters, feed pulse and unchanged board checks passed'

-- Job sources in the admin portal (migrations 030 and 032).
\o /dev/null
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
set role authenticated;
do $$begin
 begin perform public.ezjobs_admin_companies();raise exception 'Expected admin refusal';exception when sqlstate '42501' then null;end;
 begin perform public.ezjobs_admin_geographies();raise exception 'Expected admin refusal';exception when sqlstate '42501' then null;end;
 begin perform public.ezjobs_admin_source_filters();raise exception 'Expected admin refusal';exception when sqlstate '42501' then null;end;
 begin perform public.ezjobs_admin_queue_sources(null);raise exception 'Expected admin refusal';exception when sqlstate '42501' then null;end;
 begin perform public.ezjobs_admin_add_employer('{}');raise exception 'Expected admin refusal';exception when sqlstate '42501' then null;end;
end $$;
reset role;
insert into ezjobs.cities(id,country_code,name,timezone,currency,lat,lng,enabled) values('manchester','GB','Manchester','Europe/London','GBP',53.48,-2.24,false) on conflict do nothing;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',false);
set role authenticated;
select test_assert((public.ezjobs_admin_companies()->'summary'->>'companies')::int>=1,'Administrators see every company');
select test_assert((public.ezjobs_admin_companies('{"q":"monz"}')->>'total')::int=1,'Companies can be searched');
select test_assert(jsonb_array_length(public.ezjobs_admin_companies('{"size":1}')->'rows')=1,'Companies come in pages');
select test_assert((public.ezjobs_admin_companies('{"country":"GB","city":"london"}')->'rows'->0->'boards') is not null,'A company row carries its boards');
select test_assert(exists(select 1 from jsonb_array_elements(public.ezjobs_admin_geographies()) g where g->>'code'='GB'),'Countries and cities are listed for filters');
select test_assert(exists(select 1 from jsonb_array_elements(public.ezjobs_admin_source_filters()) g where g->>'code'='GB'),'Source countries and cities are listed for filters');
select test_assert(public.ezjobs_admin_queue_sources(array['test:incremental'])=1,'A board can be queued for a read');
select test_assert(not (public.ezjobs_admin_set_source('test:incremental',false)->>'enabled')::boolean,'A board can be switched off');
select test_assert((public.ezjobs_admin_companies('{"q":"monzo","status":"all"}')->'rows'->0->>'name')='Monzo','Switched off boards stay listed');
select public.ezjobs_admin_set_source('test:incremental',true);
select test_assert((public.ezjobs_admin_add_employer('{"provider":"ashby","slug":"newco","name":"New Co","website":"https://newco.example","company_id":"newco","city":"london","lat":51.51,"lng":-0.12}')->>'source_id')='ashby:newco','An administrator can add an employer board');
do $$begin
 begin perform public.ezjobs_admin_add_employer('{"provider":"ashby","slug":"newco","name":"New Co","website":"https://newco.example","company_id":"newco","city":"london","lat":51.51,"lng":-0.12}');raise exception 'Expected duplicate refusal';exception when sqlstate '23505' then null;end;
 begin perform public.ezjobs_admin_add_employer('{"provider":"ftp","slug":"x","name":"X","website":"https://x.example","company_id":"x","city":"london","lat":51.51,"lng":-0.12}');raise exception 'Expected validation';exception when sqlstate '22023' then null;end;
 begin perform public.ezjobs_admin_add_employer('{"provider":"ashby","slug":"far","name":"Far","website":"https://far.example","company_id":"far","city":"manchester","lat":51.51,"lng":-0.12}');raise exception 'Expected a position near the city';exception when sqlstate '22023' then null;end;
end $$;
select test_assert((public.ezjobs_admin_add_employer('{"provider":"lever","slug":"newco","company_id_existing":"newco","city":"manchester","lat":53.48,"lng":-2.24}')->>'office_id')='manchester-newco','A second board can be added in another city for the same employer');
select test_assert((public.ezjobs_admin_add_employer('{"name":"Portal Co","website":"https://portal.example","careers_url":"https://portal.example/careers","company_id":"portal-co","city":"london","lat":51.5,"lng":-0.1}')->>'source_id') is null,'A portal with no readable board is saved for later');
select test_assert((public.ezjobs_admin_companies('{"status":"unreadable"}')->>'total')::int>=1,'Portals waiting for a connector can be listed');
select test_assert((public.ezjobs_admin_add_board_city('ashby:newco','manchester',53.48,-2.24)->>'office_id')='manchester-newco','A board can be read for another city');
reset role;
select test_assert((select count(*) from ezjobs.source_offices where source_id='ashby:newco')=2,'The board now draws in both cities');
select test_assert((select careers_url from ezjobs.companies where id='portal-co')='https://portal.example/careers','The job portal link is kept');
\o
\echo 'Admin job source checks passed'

-- Teamtailor and BambooHR boards, the sponsor register, sponsor badges and suggestions (migration 033).
\o /dev/null
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
set role authenticated;
do $$begin
 begin perform public.ezjobs_admin_sponsor_status();raise exception 'Expected admin refusal';exception when sqlstate '42501' then null;end;
 begin perform public.ezjobs_admin_sponsors();raise exception 'Expected admin refusal';exception when sqlstate '42501' then null;end;
 begin perform public.ezjobs_admin_suggestions();raise exception 'Expected admin refusal';exception when sqlstate '42501' then null;end;
 begin perform public.ezjobs_admin_set_sponsor('monzo','rejected');raise exception 'Expected admin refusal';exception when sqlstate '42501' then null;end;
 begin perform public.ezjobs_sponsor_begin();raise exception 'Expected service-only refusal';exception when sqlstate '42501' then null;end;
 begin perform public.ezjobs_probe_claim(5);raise exception 'Expected service-only refusal';exception when sqlstate '42501' then null;end;
end $$;
reset role;
do $$declare g integer; filler jsonb; begin
 g:=public.ezjobs_sponsor_begin();
 perform public.ezjobs_sponsor_load(g,'[{"name":"Monzo Bank Ltd","norm":"monzo bank","key":"monzobank","trading":null,"town":"London","county":"","london":true,"rating":"A","routes":["Skilled Worker"]},
  {"name":"Acme Labs Ltd","norm":"acme labs","key":"acmelabs","trading":null,"town":"London","county":"","london":true,"rating":"A","routes":["Skilled Worker","Global Business Mobility: Senior or Specialist Worker"]}]');
 select jsonb_agg(jsonb_build_object('name','Filler '||i,'norm','filler '||i,'key','filler'||i,'town','Truro','county','','london',false,'rating','A','routes',jsonb_build_array('Skilled Worker'))) into filler from generate_series(1,1000) i;
 perform public.ezjobs_sponsor_load(g,filler);
 perform test_assert((public.ezjobs_sponsor_finish(g,'{"source_url":"https://assets.publishing.service.gov.uk/media/x/register.csv","organisations":1002}')->>'rows')::int=1002,'A register generation is loaded and swapped in');
 begin perform public.ezjobs_sponsor_finish(g+5,'{}');raise exception 'Expected a stale generation refusal';exception when sqlstate '22023' then null;end;
 perform test_assert(jsonb_array_length(public.ezjobs_sponsor_candidates(array['monzo']))=1,'A brand finds its longer legal name');
 perform test_assert(public.ezjobs_sponsor_set_matches('[{"company_id":"monzo","register_name":"Monzo Bank Ltd","town":"London","rating":"A","routes":["Skilled Worker"],"match":"brand"}]',array['monzo'])=1,'Matches are stored');
 perform test_assert(ezjobs.company_sponsor('monzo') is null,'A brand match waits for review before it is shown');
 perform test_assert(jsonb_array_length(public.ezjobs_probe_claim(5))=1,'Unmatched sponsors in a listed city are claimed for a board search');
 perform test_assert(jsonb_array_length(public.ezjobs_probe_claim(5))=0,'A sponsor is only searched once');
 perform test_assert(public.ezjobs_probe_record('[{"norm":"acme labs","register_name":"Acme Labs Ltd","town":"London","rating":"A","routes":["Skilled Worker"],"provider":"ashby","slug":"acme","board_total":9,"here":3,"fresh":2,"sample":[{"title":"Engineer"}]},
  {"norm":"acme labs","register_name":"Acme Labs Ltd","provider":"greenhouse","slug":"acme-far","here":0}]')=1,'Only boards with roles here become suggestions');
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',false);
set role authenticated;
select test_assert((public.ezjobs_admin_sponsor_status()->'matches'->>'review')::int=1,'Administrators see matches waiting for review');
select test_assert((public.ezjobs_admin_sponsors('{"status":"review"}')->'rows'->0->>'register_name')='Monzo Bank Ltd','Matches can be listed for review');
select test_assert((public.ezjobs_admin_set_sponsor('monzo','confirmed')->>'name')='Monzo Bank Ltd','An administrator confirms a match');
select test_assert(jsonb_array_length(public.ezjobs_admin_sponsor_search('acme'))=1,'The register can be searched');
select test_assert((public.ezjobs_admin_suggestions()->'rows'->0->>'url')='https://jobs.ashbyhq.com/acme','Suggestions carry the board link');
select test_assert((public.ezjobs_admin_set_suggestion((public.ezjobs_admin_suggestions()->'rows'->0->>'id')::bigint,'dismissed')->>'status')='dismissed','A suggestion can be dismissed');
select test_assert(not public.ezjobs_admin_set_probing(false),'Background board searches can be paused');
select test_assert((public.ezjobs_admin_add_employer('{"provider":"teamtailor","slug":"careers.tt-co.com","name":"TT Co","company_id":"tt-co","city":"london","lat":51.51,"lng":-0.12}')->>'source_id')='teamtailor:careers.tt-co.com','A Teamtailor board on the employer''s own host can be added without a website');
reset role;
select test_assert((select website from ezjobs.companies where id='tt-co')='https://careers.tt-co.com/jobs','The board stands in for a missing website');
select test_assert(ezjobs.board_url('bamboohr','acme')='https://acme.bamboohr.com/careers','BambooHR boards have a public link');
do $$begin
 perform public.ezjobs_sponsor_set_matches('[]',array['monzo']);
 perform test_assert(ezjobs.company_sponsor('monzo') is not null,'An administrator''s decision survives automatic re-matching');
end $$;
select test_assert((select count(*) from ezjobs._eligible('{"sponsor_only":true}'))<=(select count(*) from ezjobs._eligible('{}')),'The visa sponsor filter narrows discovery');
select test_assert(not exists(select 1 from ezjobs._eligible('{"sponsor_only":true}') e join ezjobs.jobs j on j.id=e.id where j.company_id<>'monzo'),'Only confirmed sponsors pass the filter');
set role service_role;
select test_assert(public.ezjobs_search('{"sponsor_only":true}') is not null,'Visitors can filter by visa sponsor');
reset role;
\o
\echo 'Sponsor register, visa sponsor and suggestion checks passed'

-- Cities you add, sponsors in every city and administrator activity (migration 039).
\o /dev/null
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
set role authenticated;
do $$begin
 begin perform public.ezjobs_admin_add_city('{}');raise exception 'Expected admin refusal';exception when sqlstate '42501' then null;end;
 begin perform public.ezjobs_admin_set_city('manchester',true);raise exception 'Expected admin refusal';exception when sqlstate '42501' then null;end;
 begin perform public.ezjobs_admin_geographies();raise exception 'Expected admin refusal';exception when sqlstate '42501' then null;end;
 begin perform public.ezjobs_admin_city_candidates('manchester');raise exception 'Expected admin refusal';exception when sqlstate '42501' then null;end;
 begin perform public.ezjobs_admin_activity();raise exception 'Expected admin refusal';exception when sqlstate '42501' then null;end;
end $$;
reset role;
set role anon;
do $$begin
 begin perform public.ezjobs_admin_activity();raise exception 'Expected anonymous refusal';exception when sqlstate '42501' then null;end;
end $$;
select test_assert(not exists(select 1 from jsonb_array_elements(public.ezjobs_geographies()) g where g->>'id'='manchester'),'A collected city stays out of the public list');
select test_assert(not has_function_privilege('anon','public.ezjobs_directory_cities()','execute'),'Directory metadata is service only');
reset role; set role service_role;
with original as (
 select jsonb_agg(jsonb_build_array(j->'id',j->'title',j->'company_id',j->'name',
   j->'team',j->'workplace',j->'published_at',j->'posted_precision',j->'location_scope',
   j->'salary_min',j->'salary_max',j->'currency',j->'substantive',j->'cities') order by n) rows
 from jsonb_array_elements(public.ezjobs_directory_batch(now(),null,null)) with ordinality t(j,n)
)
select test_assert(coalesce(rows=public.ezjobs_directory_rows(now(),null,null)::jsonb,false),
 'Compact Directory rows preserve every field and cursor order') from original;
select test_assert((select jsonb_agg(g order by g->>'id') from jsonb_array_elements(public.ezjobs_directory_cities()) g)
 = (select jsonb_agg(jsonb_build_object('id',g->>'id','label',g->>'label','country',g->>'country','country_code',g->>'country_code') order by g->>'id')
 from jsonb_array_elements(public.ezjobs_geographies()) g),'Directory matches public geography labels and visibility');
reset role; set role anon;
select test_assert((select (g->>'roles') is not null and (g->>'companies') is not null from jsonb_array_elements(public.ezjobs_geographies()) g where g->>'id'='london'),'Public cities say how much they hold');
reset role;
select test_assert(not has_function_privilege('anon','public.ezjobs_admin_geographies()','execute'),'Anonymous callers cannot read the city report');
update ezjobs.cities set aliases=array_append(aliases,'mcr fixture') where id='manchester';
update ezjobs.sources set board_places='[{"place":"Manchester","count":3},{"place":"  MCR FIXTURE ","count":1},{"place":"Leeds","count":1}]' where id='teamtailor:careers.tt-co.com';
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',false);
set role authenticated;
select test_assert((public.ezjobs_admin_city_candidates('manchester')->0->>'roles')::int=4,'Boards that already hire in a city are found for it');
select test_assert((select (c->>'candidates')::int from jsonb_array_elements(public.ezjobs_admin_geographies()) g, jsonb_array_elements(g->'cities') c where c->>'id'='manchester')=1,'The city list counts boards waiting to be read there');
select test_assert((public.ezjobs_admin_add_board_city('teamtailor:careers.tt-co.com','manchester',53.48,-2.24)->>'office_id') is not null,'A found board is read for the city');
select test_assert(jsonb_array_length(public.ezjobs_admin_city_candidates('manchester'))=0,'A board read for the city is no longer a candidate');
select test_assert((select (c->>'candidates')::int from jsonb_array_elements(public.ezjobs_admin_geographies()) g, jsonb_array_elements(g->'cities') c where c->>'id'='manchester')=0,'The same source leaves the report when linked');
select test_assert((public.ezjobs_admin_set_city('manchester',true)->>'public')::boolean,'An administrator makes a city public');
select test_assert((public.ezjobs_admin_add_city('{"name":"Reykjavik","country_code":"IS","country":"Iceland","lat":64.15,"lng":-21.94,"timezone":"Atlantic/Reykjavik","currency":"EUR"}')->>'id')='reykjavik','A city in a new country is added hidden');
do $$begin
 begin perform public.ezjobs_admin_add_city('{"name":"Reykjavik","country_code":"IS","country":"Iceland","lat":64.15,"lng":-21.94,"timezone":"Atlantic/Reykjavik","currency":"EUR"}');raise exception 'Expected a duplicate refusal';exception when sqlstate '23505' then null;end;
 begin perform public.ezjobs_admin_add_city('{"name":"Nowhere","country_code":"GB","lat":52,"lng":0,"timezone":"Mars/Olympus","currency":"GBP"}');raise exception 'Expected a time zone refusal';exception when sqlstate '22023' then null;end;
 begin perform public.ezjobs_admin_add_city('{"name":"X","country_code":"GB","lat":52,"lng":0,"timezone":"Europe/London","currency":"GBP"}');raise exception 'Expected a name refusal';exception when sqlstate '22023' then null;end;
 begin perform public.ezjobs_admin_set_city('atlantis',true);raise exception 'Expected an unknown city refusal';exception when sqlstate 'P0002' then null;end;
end $$;
select test_assert(not has_function_privilege('anon','public.ezjobs_invoice_checks()','execute') and
 not has_function_privilege('authenticated','public.ezjobs_invoice_checks()','execute') and
 has_function_privilege('service_role','public.ezjobs_invoice_checks()','execute'),'Invoice identifiers are service only');
select test_assert(not has_function_privilege('anon','public.ezjobs_admin_monitor()','execute'),'Anonymous monitor access denied');
select test_assert(public.ezjobs_admin_activity()->'recent'='[]'::jsonb,'No individual event feed');
select test_assert((select jsonb_array_length(m->'days')=14 and m->>'paid'='0' and m->>'renewing'='0'
 and m->'catalogue' ? 'fresh_roles' and jsonb_array_length(m->'retries')<=10 from public.ezjobs_admin_monitor() m),'Admin monitor covers two weeks and excludes test payments');
select test_assert((select m->'collector'='{"edge":false,"dispatches":0,"vercel":0,"checked":null,"last_vercel":null}'::jsonb
 from public.ezjobs_admin_monitor() m),'Admin receives only aggregate collector counters');
select test_assert((public.ezjobs_admin_activity(14)->'health'->>'boards')::int>0,'Activity reports the state of collection');
select test_assert(jsonb_array_length(public.ezjobs_admin_activity(14)->'days')=14,'Activity covers each day asked for');
select test_assert((public.ezjobs_admin_activity(14)->'members') ? '10000000-0000-4000-8000-000000000001','Activity lists what each member keeps');
do $$begin
 begin perform public.ezjobs_admin_activity(400);raise exception 'Expected a range refusal';exception when sqlstate '22023' then null;end;
end $$;
reset role;
select test_assert(not (select enabled from ezjobs.cities where id='reykjavik') and not (select enabled from ezjobs.countries where code='IS'),'A new city and its country start hidden');
-- Only London and Manchester stay public here, so London becomes the last public city below.
update ezjobs.cities set enabled=false where id not in ('london','manchester');
set role anon;
select test_assert(exists(select 1 from jsonb_array_elements(public.ezjobs_geographies()) g where g->>'id'='manchester'),'A public city is listed for everyone');
reset role;
set role authenticated;
select test_assert(not (public.ezjobs_admin_set_city('manchester',false)->>'public')::boolean,'A city can be hidden again');
do $$begin
 begin perform public.ezjobs_admin_set_city('london',false);raise exception 'Expected the last public city to stay';exception when sqlstate '22023' then null;end;
end $$;
reset role;
insert into ezjobs.sponsor_register(generation,name,norm,key,trading,town,county,london,rating,routes)
select m.generation,'Northern Data Labs Ltd','northern data labs','northerndatalabs',null,'Manchester','',false,'A',array['Skilled Worker'] from ezjobs.sponsor_register_meta m;
update ezjobs.sponsor_register_meta set probe_enabled=true;
select test_assert(jsonb_array_length(public.ezjobs_probe_claim(5,'leeds'))=0,'A search can be kept to one city');
select test_assert((public.ezjobs_probe_claim(5)->0->>'city_id')='manchester','Sponsors in any listed city are claimed, with their city');
select test_assert(public.ezjobs_probe_record('[{"norm":"northern data labs","register_name":"Northern Data Labs Ltd","town":"Manchester","rating":"A","routes":["Skilled Worker"],"provider":"ashby","slug":"northerndata","city_id":"manchester","board_total":5,"here":2,"fresh":1,"sample":[]}]')=1,'A suggestion keeps its city');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',false);
set role authenticated;
select test_assert((public.ezjobs_admin_suggestions('{"city":"manchester"}')->'rows'->0->>'city_name')='Manchester','Suggestions can be narrowed to a city');
select test_assert((public.ezjobs_admin_suggestions('{"city":"manchester"}')->>'total')::int=1,'Only that city''s suggestions are listed');
reset role;
\o
\echo 'City, multi-city sponsor and administrator activity checks passed'

-- Exercise operator registration without exposing an ingestion RPC to users.
do $$
declare
 b jsonb:='[{"provider":"ashby","slug":"trial.jobs","company":"trial-jobs","name":"Trial Jobs","create_board":true,"locations":[{"city":"london","lat":51.50,"lng":-0.12}]}]';
begin
 perform test_assert(not has_function_privilege('authenticated','ezjobs.queue_reviewed_coverage(jsonb)','execute')
   and not has_function_privilege('anon','ezjobs.queue_reviewed_coverage(jsonb)','execute'),'Bulk registration stays private');
 perform test_assert(ezjobs.queue_reviewed_coverage(b)=array['ashby:trial.jobs'],'One board queued');
 perform test_assert(ezjobs.queue_reviewed_coverage(b)='{}'::text[],'Replay is a no-op');
 perform test_assert((select location_precision='city' from ezjobs.offices where id='london-trial-jobs'),'No inferred exact address');
 perform test_assert(not exists(select from ezjobs.jobs where company_id='trial-jobs'),'Registration does not publish roles');
 begin
  perform ezjobs.queue_reviewed_coverage(jsonb_set(b,'{0,locations,0,city}','"unknown"'));
  raise exception 'Unverified market accepted';
 exception when others then if sqlerrm not like 'Unsupported location%' then raise; end if; end;
 update ezjobs.sources set enabled=false where id='ashby:trial.jobs';
 begin
  perform ezjobs.queue_reviewed_coverage(b);
  raise exception 'Disabled board accepted';
 exception when others then if sqlerrm not like 'Disabled, changed or busy%' then raise; end if; end;
end $$;

do $$
declare b jsonb:='[{"provider":"lever","slug":"eu/sample","company":"trial-eu","name":"Trial EU","create_board":true,"locations":[{"city":"london","lat":51.51,"lng":-0.12}]}]';
begin
 perform test_assert(ezjobs.queue_reviewed_coverage(b)=array['lever:eu/sample'],'Regional board registered');
 perform test_assert((select careers_url='https://jobs.eu.lever.co/sample' from ezjobs.companies where id='trial-eu'),'Correct EU board URL');
 perform test_assert(ezjobs.board_url('lever','sample')='https://jobs.lever.co/sample','Default Lever host unchanged');
 begin
   perform ezjobs.queue_reviewed_coverage(jsonb_set(b,'{0,slug}','"eu/../sample"'));
   raise exception 'Invalid region accepted';
 exception when others then if sqlerrm not like 'Invalid board%' then raise; end if; end;
end $$;

select test_assert(not has_function_privilege('anon','public.ezjobs_world_registry()','execute')
 and not has_function_privilege('authenticated','public.ezjobs_world_registry()','execute')
 and has_function_privilege('service_role','public.ezjobs_world_registry()','execute'),'Private worldwide registry');
select test_assert(not exists(select from jsonb_array_elements(public.ezjobs_world_registry()) b where b->>'id'='ashby:trial.jobs'),'Disabled feeds are excluded from the index registry');

select test_assert(not exists(select 1 from unnest(array[
 'Test job','TEST','Dummy',' Dummy   Position ','Test Role','Dummy Job Posting']) t where ezjobs.professional_role(t)),
 'Exact placeholder titles excluded');
select test_assert(not exists(select 1 from unnest(array[
 'Test Engineer','Test Analyst','Senior Software Engineer in Test','Test Pilot']) t where not ezjobs.professional_role(t)),
 'Professional testing roles remain visible');
select test_assert(not exists(select 1 from unnest(array[
 'Unarmed Security Officer (Night)','Security Guard','Part -time Security officer- Buckhead','Last Mile Driver (Austin)',
 'Evergreen - Security Officer – Miami Downtown, FL','Gate Security Officer','Lobby / Mobile Security Officer',
 'Security Officer Road Supervisor','Unarmed Security Rover Guard','Regional CDL Delivery Driver',
 'District Heavy Equipment CDL Driver','Non-CDL Delivery Driver','Reach Truck Driver',
 'Porter, Part-Time','Temporary Porter','Sous Chef',
 'Breakfast Chef','Night Shift Warehouse Returns Associate (Temp to perm)',
 'Truck Driver','CDL Driver','Cleaner','Office Cleaner','Warehouse Associate','Barista | London','Cashier',
 'Heavy Equipment Mechanic','Maintenance Technician','Open Application','Retail Security Guard']) t where ezjobs.professional_role(t)),
 'Frontline, manual and speculative roles excluded');
select test_assert(not exists(select 1 from unnest(array[
 'Account Manager: Retail Security','Security Engineer','Chief Information Security Officer','Security Officer - Classified Information',
 'Regional Driver Software Engineer','Chef de projet marketing','Warehouse Team Manager',
 'Facility Security Officer (FSO)','Mobile Security Engineer','Evergreen - AI Engineer',
 'Driver Software Engineer','Vehicle Driver Experience Product Manager','Growth Marketing Lead','Sales Executive','Financial Analyst',
 'Data Warehouse Engineer','Delivery Manager','Accountant','Marketing Manager, Retail','Senior Mechanical Engineer','Cleaner Energy Analyst']) t
 where not ezjobs.professional_role(t)),'Professional roles across industries');

select test_assert(ezjobs.poll_interval('ashby','unused-no-activity') between interval '20 hours' and interval '20 hours 12 minutes','Quiet sources stay within the budget and three-day cutoff');
begin;
update ezjobs.sources set board_total=500 where id='ashby:trial.jobs';
select test_assert(ezjobs.poll_interval('ashby','trial.jobs') between interval '8 hours' and interval '8 hours 12 minutes','Large board has a bounded read schedule');
rollback;

select test_assert((select schedule='7 */2 * * *' from cron.job where jobname='ezjobs-board-finder'),
 'Sponsor discovery has its own CPU reserve');
select test_assert((select schedule='*/10 * * * *' from cron.job where jobname='ezjobs-sources'),
 'Registered employer schedule is preserved');
select test_assert(strpos(pg_get_functiondef('public.ezjobs_directory_rows(timestamptz,timestamptz,text)'::regprocedure),'limit 12000')>0
 and not has_function_privilege('anon','public.ezjobs_directory_rows(timestamptz,timestamptz,text)','execute'),
 'Larger directory page stays server-only');

-- Search cache storage is independent of historical role details.
begin;
insert into ezjobs.jobs(id,company_id,title,team,workplace,description,search_text,source_provider,source_board,source_job_id,source_url,published_at,status)
 values ('vector-proof','monzo','Market analyst','Operations','Remote','Experience in quantum optics','monzo market analyst london','greenhouse','monzo','vector-proof','https://example.org/vector-proof',now()-interval '30 days','open');
insert into ezjobs.job_offices(job_id,office_id) values('vector-proof','london-monzo');
select test_assert((select search_document is null from ezjobs.jobs where id='vector-proof')
 and exists(select from ezjobs._eligible('{"query":"optics","company":"monzo","include_older":true}') where id='vector-proof')
 and not exists(select from ezjobs._eligible('{"query":"optics"}') where id='vector-proof'),'Old company search reconstructs words without leaking expired roles');
update ezjobs.jobs set published_at=now() where id='vector-proof';
select test_assert(exists(select from ezjobs._eligible(jsonb_build_object('query','"quantum optics"')) where id='vector-proof'),'Phrase positions survive fresh publication');
update ezjobs.jobs set description='Software for hospital administration' where id='vector-proof';
select test_assert(exists(select from ezjobs._eligible('{"query":"hospital"}') where id='vector-proof')
 and not exists(select from ezjobs._eligible('{"query":"optics"}') where id='vector-proof'),'A description edit refreshes search terms');
update ezjobs.jobs set status='closed' where id='vector-proof';
select test_assert((select not keywords and description='Software for hospital administration' from ezjobs.jobs where id='vector-proof'),'Closure leaves the word index and keeps the text');
update ezjobs.jobs set status='open' where id='vector-proof';
select test_assert((select keywords from ezjobs.jobs where id='vector-proof')
 and exists(select from ezjobs._eligible('{"query":"hospital"}') where id='vector-proof'),'Reopening restores search terms');
rollback;
