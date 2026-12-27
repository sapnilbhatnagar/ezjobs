begin;
insert into ezjobs.sources(id,company_id,provider,slug,provenance,next_poll_at,reviewed_regions)
 values('greenhouse:scope','monzo','greenhouse','scope','Test fixture',now(),'{"Belfast, Northern Ireland":"GB"}');
do $$
declare
 s text:='greenhouse:scope'; l uuid; claim jsonb; page jsonb;
 j jsonb:='{"id":"scope-test","source_job_id":"42","source_url":"https://job-boards.greenhouse.io/scope/jobs/42","title":"Data Pipeline Engineer","team":"Engineering","department":"","workplace":"Hybrid","seniority":"Senior","location_label":"Belfast, Northern Ireland","search_text":"belfast engineer","posted_precision":"exact","office_ids":[],"location_scope":"regional","listing_country":"GB"}';
 opts jsonb;
 baseline jsonb:=public.ezjobs_health();
 report jsonb;
begin
 claim:=public.ezjobs_claim_sources(1,array[s])->0;
 l:=(claim->>'lease')::uuid;
 perform test_assert(claim->'reviewed_regions'->>'Belfast, Northern Ireland'='GB','Claim includes approval');
 j:=j||jsonb_build_object('published_at',now()-interval '1 day','description',repeat('Detailed job description ',32));
 begin
  perform public.ezjobs_reconcile_source(s,l,jsonb_build_array(j||'{"listing_country":"US"}'),1,now(),gen_random_uuid());
  raise exception 'Unreviewed location accepted';
 exception when others then if sqlerrm<>'Invalid role location' then raise; end if; end;
 perform public.ezjobs_reconcile_source(s,l,jsonb_build_array(j),1,now(),gen_random_uuid());
 perform test_assert(exists(select from ezjobs._eligible('{"city":"world"}') where id='scope-test'),'Worldwide');
 perform test_assert(exists(select from ezjobs._eligible('{"city":"country:GB"}') where id='scope-test'),'Country');
 for opts in select value from jsonb_array_elements('[{"city":"london"},{"city":"country:US"},{"city":"world","located_only":true},{"city":"world","west":-8,"east":8,"south":48,"north":60}]')
 loop
  perform test_assert(not exists(select from ezjobs._eligible(opts) where id='scope-test'),'No unverified city, office or area');
 end loop;
 perform test_assert(not exists(select from ezjobs.job_offices where job_id='scope-test'),'No pin');
 perform test_assert(public.ezjobs_job('scope-test')->'offices'='[]','Details without offices');
 perform test_assert(public.ezjobs_roles(array['scope-test'])->0->>'listing_country'='GB','Saved lookup');
 page:=public.ezjobs_job_page('scope-test');
 perform test_assert(page->'role'->>'location_label'='Belfast, Northern Ireland' and page->'rows' @> '[{"id":"scope-test","cities":[],"listing_country":"GB"}]','Public page');
 perform test_assert(exists(select from json_array_elements(public.ezjobs_directory_rows(now(),null,null)) d where d->>0='scope-test' and d->>14='GB' and d->>15='Belfast, Northern Ireland'),'Directory tuple');
 perform test_assert((public.ezjobs_atlas()::jsonb->'groups') @> '[["monzo","Engineering","Hybrid",true,["country:GB"],1]]','Atlas group');
 report:=public.ezjobs_health();
 perform test_assert((report#>>'{catalogue,fresh_roles}')::int=(baseline#>>'{catalogue,fresh_roles}')::int+1,
   'A regional job without an office counts once in health');
 insert into ezjobs.offices(id,company_id,city_id,lat,lng) values('second-london','monzo','london',51.52,-.08);
 insert into ezjobs.job_offices(job_id,office_id) values('job-a','second-london');
 perform test_assert((select h->'catalogue'=report->'catalogue' and h->'days'=report->'days' from public.ezjobs_health() h),
   'A second enabled office cannot duplicate a job in health or the daily chart');
 -- Simulate a country without a mapped city and check all public read paths.
 update ezjobs.jobs set listing_country='NZ',location_label='Wellington, New Zealand' where id='scope-test';
 perform test_assert(exists(select from ezjobs._eligible('{"city":"country:NZ"}') where id='scope-test'),'No city required');
 perform test_assert(public.ezjobs_geographies() @> '[{"id":"country:NZ","roles":1,"companies":1}]','Country picker');
 perform test_assert(public.ezjobs_directory_cities() @> '[{"id":"country:NZ","country":"New Zealand"}]','Country directory');
 perform test_assert((public.ezjobs_atlas()::jsonb->'groups') @> '[["monzo","Engineering","Hybrid",true,["country:NZ"],1]]','Regional atlas');
 update ezjobs.jobs set listing_country='GB',location_label='Belfast, Northern Ireland' where id='scope-test';
 perform test_assert(not public.ezjobs_geographies() @> '[{"id":"country:NZ"}]','No empty markets');
 update ezjobs.sources set next_poll_at=now() where id=s;
 l:=(public.ezjobs_claim_sources(1,array[s])->0->>'lease')::uuid;
 perform public.ezjobs_reconcile_source(s,l,'[]',0,now(),gen_random_uuid());
 perform test_assert(public.ezjobs_job('scope-test')->>'status'='open','One empty read cannot close');
 update ezjobs.sources set next_poll_at=now() where id=s;
 l:=(public.ezjobs_claim_sources(1,array[s])->0->>'lease')::uuid;
 perform public.ezjobs_reconcile_source(s,l,'[]',0,now(),gen_random_uuid());
 perform test_assert(public.ezjobs_job('scope-test')->>'status'='closed' and public.ezjobs_job_page('scope-test') is null,'Closed only in history');
 perform test_assert((select h->'catalogue'=baseline->'catalogue' and h->'days'=baseline->'days' from public.ezjobs_health() h),
   'Closing the regional role restores the original health totals');
end $$;
rollback;

begin;
do $$
declare
 b jsonb:='[{"provider":"greenhouse","slug":"countrytrial","company":"countrytrial","name":"Country Trial","create_board":true,"locations":[]}]';
 s text:='greenhouse:countrytrial'; claim jsonb; invalid jsonb;
begin
 perform test_assert(not has_function_privilege('service_role','ezjobs.queue_reviewed_coverage(jsonb)','execute'),'No service registration');
 for invalid in select value from jsonb_array_elements('[{},{"Unknown":"XX"},{"":"NZ"}]')
 loop
  begin
   perform ezjobs.queue_reviewed_coverage(jsonb_set(b,'{0,regions}',invalid));
   raise exception 'Invalid country allowed';
  exception when others then if sqlerrm<>'Invalid board or locations' then raise; end if; end;
 end loop;
 b:=jsonb_set(b,'{0,regions}','{"North Island, New Zealand":"NZ"}');
 perform test_assert(ezjobs.queue_reviewed_coverage(b)=array[s],'One new board queued');
 perform test_assert(not exists(select from ezjobs.offices where company_id='countrytrial'),'No new office');
 perform test_assert(not exists(select from ezjobs.jobs where company_id='countrytrial'),'No direct job inserts');
 begin
  perform ezjobs.queue_reviewed_coverage(b);
  raise exception 'Overwrote existing source';
 exception when others then if sqlerrm not like 'Disabled, changed or busy board%' then raise; end if; end;
 claim:=public.ezjobs_claim_sources(1,array[s])->0;
 perform test_assert(claim->'locations'='[]' and claim->'reviewed_regions'->>'North Island, New Zealand'='NZ','Unpinned claim');
 perform public.ezjobs_reconcile_source(s,(claim->>'lease')::uuid,jsonb_build_array(
  '{"id":"region-trial-role","source_job_id":"121","source_url":"https://job-boards.greenhouse.io/countrytrial/jobs/121",
    "title":"Senior Account Manager","team":"Sales","department":"","workplace":"Remote","seniority":"Senior",
    "location_label":"North Island, New Zealand","search_text":"senior account manager","posted_precision":"exact",
    "office_ids":[],"location_scope":"regional","listing_country":"NZ"}'::jsonb ||
   jsonb_build_object('published_at',now()-interval '1 day','description',repeat('Detailed responsibilities ',20))),
   1,now(),gen_random_uuid());
 perform test_assert(exists(select from ezjobs._eligible('{"city":"country:NZ"}') where id='region-trial-role'),'New employer searchable');
 perform test_assert(public.ezjobs_job_page('region-trial-role')->'role'->'offices'='[]','Employer preview needs no office');
end $$;
rollback;

-- A multi-scope employer's newest job may be nationwide. It must never
-- take over the office or count as another role at that office.
begin;
insert into ezjobs.companies(id,name,website)
 values('scope-mixed','Mixed scope fixture','https://example.invalid');
insert into ezjobs.offices(id,company_id,city_id,area,lat,lng,location_precision)
 values('scope-mixed-office','scope-mixed','london','London',51.51,-0.1,'verified');
insert into ezjobs.jobs(id,company_id,title,team,workplace,description,search_text,source_provider,source_board,source_job_id,source_url,published_at,location_scope,location_label,listing_country)
 select 'scope-mixed-'||scope,'scope-mixed','Account Manager','Sales','Hybrid',repeat('Employer role details ',20),'account manager',
  'greenhouse','scope-mixed',scope,'https://example.invalid/'||scope,now()-age,scope,label,code
 from (values ('country','UK',null,interval '1 hour'),('regional','South West, England','GB',interval '2 hours'),
              ('city','London',null,interval '3 hours')) roles(scope,label,code,age);
insert into ezjobs.job_offices(job_id,office_id)
 values('scope-mixed-city','scope-mixed-office'),('scope-mixed-country','scope-mixed-office');
do $$
declare base jsonb:='{"city":"london","company":"scope-mixed"}'; markers jsonb;
begin
 perform test_assert((public.ezjobs_search(base||'{"city":"world"}')->>'total')::int=3,'World search retains all scopes');
 perform test_assert((public.ezjobs_search(base||'{"city":"country:GB"}')->>'total')::int=3,'National search retains all scopes');
 perform test_assert((public.ezjobs_search(base)->>'total')::int=2,'Ordinary city search includes nationwide eligibility');
 markers:=public.ezjobs_map(base);
 perform test_assert(markers#>>'{items,0,job,id}'='scope-mixed-city' and markers#>>'{items,0,role_count}'='1',
  'Only local roles contribute to marker counts and representatives');
 perform test_assert((public.ezjobs_search(base||'{"located_only":true,"west":-0.11,"east":-0.09,"south":51.50,"north":51.52}')->>'total')::int=1,
  'The employer office cannot locate a national job within a search area');
 update ezjobs.jobs set status='closed' where id='scope-mixed-city';
 perform test_assert(public.ezjobs_map(base)->'items'='[]','No markers remain after the last city role closes');
end $$;
rollback;

begin;
do $$
declare
 b jsonb;
 p text;
begin
 foreach p in array array['workable','teamtailor'] loop
  b:=jsonb_build_array(jsonb_build_object('provider',p,'slug','uk-board','company',p||'-trial',
    'name',p||' UK trial','create_board',true,'locations','[]'::jsonb,'regions','{"Cardiff":"GB"}'::jsonb));
  begin
   perform ezjobs.queue_reviewed_coverage(jsonb_set(b,'{0,slug}','"careers.example.com"'));
   raise exception 'Accepted custom domain';
  exception when others then if sqlerrm<>'Invalid board or locations' then raise; end if; end;
  perform test_assert(ezjobs.queue_reviewed_coverage(b)=array[p||':uk-board'],'UK feed queued');
  perform test_assert((public.ezjobs_claim_sources(1,array[p||':uk-board'])->0->'reviewed_regions'->>'Cardiff')='GB','Region retained');
  perform test_assert(not exists(select from ezjobs.offices where company_id=p||'-trial'),'No office');
 end loop;
end $$;
rollback;

begin;
insert into ezjobs.sources(id,company_id,provider,slug,provenance,next_poll_at,reviewed_regions)
values('greenhouse:automated','monzo','greenhouse','automated','Test fixture',now(),'{"Cardiff":"GB"}');
do $$
declare
 s text:='greenhouse:automated'; lease uuid; v jsonb;
 j jsonb:='{"id":"auto-gb-test","source_job_id":"42","source_url":"https://job-boards.greenhouse.io/automated/jobs/42","title":"Software Engineer","team":"Engineering","department":"","workplace":"Hybrid","seniority":"Senior","location_label":"Wrexham, Wales, United Kingdom","search_text":"wrexham software","posted_precision":"exact","office_ids":[],"location_scope":"regional","listing_country":"GB"}';
begin
 lease:=(public.ezjobs_claim_sources(1,array[s])->0->>'lease')::uuid;
 j:=j||jsonb_build_object('published_at',now()-interval '1 day','description',repeat('Detailed job description ',32));
 for v in select value from jsonb_array_elements('[{"title":"NHS Software Engineer"},{"location_label":"Wrexham"},{"location_label":"Outside, UK"},{"listing_country":"IE"},{"source_url":"https://job-boards.greenhouse.io/wrong/jobs/42"},{"title":"Marketing Manager"}]'::jsonb)
 loop
   begin
     perform public.ezjobs_reconcile_source(s,lease,jsonb_build_array(j||v),1,now(),gen_random_uuid());
     raise exception 'Invalid fallback admitted';
   exception when others then if sqlerrm<>'Invalid role location' then raise; end if; end;
 end loop;
 begin
   perform public.ezjobs_reconcile_source(s,lease,(select jsonb_agg(j) from generate_series(1,101)),101,now(),gen_random_uuid());
   raise exception 'Unbounded expansion';
 exception when others then if sqlerrm<>'Review UK intake capacity' then raise; end if; end;
 perform public.ezjobs_reconcile_source(s,lease,jsonb_build_array(j),1,now(),gen_random_uuid());
 perform test_assert(exists(select from ezjobs._eligible('{"city":"country:GB"}') where id='auto-gb-test'),'New explicit UK location');
 perform test_assert(not exists(select from ezjobs.job_offices where job_id='auto-gb-test'),'No synthetic office');
 perform test_assert(not exists(select from ezjobs._eligible('{"city":"world","located_only":true}') where id='auto-gb-test'),'No area matching');
end $$;
rollback;
