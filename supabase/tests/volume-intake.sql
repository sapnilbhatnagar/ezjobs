begin;
insert into ezjobs.countries(code,name,enabled) values('DE','Germany',true) on conflict(code) do update set enabled=true;
do $$
declare r jsonb; claim jsonb; j jsonb; l uuid; n bigint;
begin
 perform test_assert(not has_function_privilege('service_role','ezjobs.intake_boards(jsonb)','execute')
   and not has_function_privilege('anon','ezjobs.intake_boards(jsonb)','execute'),'Operator only');
 r:=ezjobs.intake_boards('[
  {"provider":"personio","slug":"com/voltest","company":"voltest","name":"Voltest","locations":[],"regions":{"Hamburg":"DE","Remote, Belgium":"BE"}},
  {"provider":"greenhouse","slug":"voltwo","company":"voltwo","name":"Vol Two","total":900,"locations":[{"city":"london","lat":51.5072,"lng":-0.1276}],"regions":{"Leeds, UK":"GB"}},
  {"provider":"greenhouse","slug":"other","company":"other-mon","name":"MONZO","locations":[],"regions":{"Leeds, UK":"GB"}},
  {"provider":"greenhouse","slug":"badplace","company":"badplace","name":"Bad Place","locations":[],"regions":{"Zagreb":"XX"}},
  {"provider":"greenhouse","slug":"nhs-trust","company":"trust","name":"Trust","locations":[],"regions":{"Leeds, UK":"GB"}},
  {"provider":"personio","slug":"evil.example/x","company":"evil","name":"Evil","locations":[],"regions":{"Berlin":"DE"}},
  {"provider":"greenhouse","slug":"noplaces","company":"noplaces","name":"No Places","locations":[],"regions":{}}]');
 perform test_assert(r->'added'='["personio:com/voltest","greenhouse:voltwo"]','Two boards added '||r::text);
 perform test_assert(jsonb_array_length(r->'skipped')=5,'Five skipped with reasons '||(r->'skipped')::text);
 perform test_assert((select careers_url from ezjobs.companies where id='voltest')='https://voltest.jobs.personio.com/','Personio address');
 perform test_assert((select count(*) from ezjobs.source_offices where source_id='greenhouse:voltwo')=1,'London office');
 perform test_assert((select board_total from ezjobs.sources where id='greenhouse:voltwo')=900 and (select board_total is null from ezjobs.sources where id='personio:com/voltest'),'Known size carried over');
 r:=ezjobs.intake_boards('[{"provider":"greenhouse","slug":"voltwo","company":"ignored","name":"Ignored","locations":[],"regions":{"Leeds, UK":"IE","Bath, UK":"GB"}}]');
 perform test_assert(r->'extended'='["greenhouse:voltwo"]','Existing board extended');
 perform test_assert((select reviewed_regions from ezjobs.sources where id='greenhouse:voltwo')='{"Leeds, UK":"GB","Bath, UK":"GB"}','Earlier review wins');

 claim:=public.ezjobs_claim_sources(1,array['personio:com/voltest'])->0; l:=(claim->>'lease')::uuid;
 j:=jsonb_build_object('id','personio-voltest-1','source_job_id','1','source_url','https://voltest.jobs.personio.com/job/1','title','Vertriebsleiter SaaS',
  'team','Sales','department','','workplace','Not stated','seniority','Not stated','location_label','Hamburg','search_text','voltest vertriebsleiter saas hamburg',
  'posted_precision','exact','office_ids','[]'::jsonb,'location_scope','regional','listing_country','DE','published_at',now()-interval '1 day',
  'description','You sell   machine learning tools to banks. '||repeat('Wir suchen dich. ',40)||' Terraform and data-platform work. Learning a machine is optional.');
 perform public.ezjobs_reconcile_source('personio:com/voltest',l,jsonb_build_array(j),1,now(),gen_random_uuid());
 perform test_assert((select keywords and search_document is null from ezjobs.jobs where id='personio-voltest-1'),'Indexed without a stored vector');
 for j in select value from jsonb_array_elements('["terraform","machine learning","\"machine learning\"","terraform \"data platform\"","terraform -\"machine tools\"","vertriebsleiter","\"data platform\"","\"data-platform\"","\"no such phrase\" or terraform","\"platform data\" or kubernetes or \"machine learning\"","\"terraform\" \"machine learning\""]') loop
  perform test_assert(exists(select from ezjobs._eligible(jsonb_build_object('city','country:DE','query',j#>>'{}')) where id='personio-voltest-1'),'Finds '||j::text);
 end loop;
 for j in select value from jsonb_array_elements('["kubernetes","\"platform data\"","terraform -\"machine learning\"","terraform -banks","\"no such phrase\" or kubernetes","terraform -\"data-platform\"","\"terraform\" \"machine tools\""]') loop
  perform test_assert(not exists(select from ezjobs._eligible(jsonb_build_object('city','country:DE','query',j#>>'{}')) where id='personio-voltest-1'),'Excludes '||j::text);
 end loop;
 update ezjobs.jobs set published_at=now()-interval '24 days' where id='personio-voltest-1';
 perform test_assert((select not keywords from ezjobs.jobs where id='personio-voltest-1'),'Expired words leave the index');
end $$;
rollback;

-- A broad phrase opens a bounded number of postings and still finds every title.
begin;
insert into ezjobs.jobs(id,company_id,title,team,workplace,description,search_text,source_provider,source_board,source_job_id,source_url,published_at,status,listing_country,location_scope,location_label)
 select 'phrase-'||n,'monzo',case when n=1300 then 'Ledger Migration Lead' else 'Analyst '||n end,'Operations','Remote','Own the ledger migration for our bank. Role '||n,
  case when n=1300 then 'monzo ledger migration lead leeds' else 'monzo analyst leeds' end,'greenhouse','monzo','phrase-'||n,'https://example.org/phrase-'||n,now()-make_interval(mins=>n),'open','GB','regional','Leeds, UK'
 from generate_series(1,1300) n;
do $$
declare n bigint;
begin
 select count(*) into n from ezjobs._eligible('{"city":"country:GB","query":"\"ledger migration\""}') where id like 'phrase-%';
 perform test_assert(n=1201,'Newest 1,200 in full and every title '||n);
 perform test_assert(exists(select from ezjobs._eligible('{"city":"country:GB","query":"\"ledger migration\""}') where id='phrase-1300'),'Older title match kept');
 select count(*) into n from ezjobs._eligible('{"city":"country:GB","query":"ledger migration"}') where id like 'phrase-%';
 perform test_assert(n=1300,'Words without quotes are unlimited '||n);
end $$;
rollback;

-- SmartRecruiters employers register with their own careers address.
begin;
do $$
declare r jsonb;
begin
 r:=ezjobs.intake_boards('[{"provider":"smartrecruiters","slug":"AcmeGroup1","company":"acme-group-test","name":"Acme Group Test","locations":[],"regions":{"Leeds, gb":"GB"},"total":12},
  {"provider":"smartrecruiters","slug":"bad/slug","company":"bad-slug-test","name":"Bad","locations":[],"regions":{"Leeds, gb":"GB"},"total":1}]');
 perform test_assert(exists(select from ezjobs.sources where id='smartrecruiters:AcmeGroup1' and board_total=12 and reviewed_regions='{"Leeds, gb":"GB"}'),'SmartRecruiters board '||r::text);
 perform test_assert((select careers_url from ezjobs.companies where id='acme-group-test')='https://careers.smartrecruiters.com/AcmeGroup1','Careers address');
 perform test_assert(not exists(select from ezjobs.companies where id='bad-slug-test'),'Path refused');
end $$;
rollback;

-- An existing employer can be linked to a city before it opens. A new one cannot.
begin;
insert into ezjobs.cities(id,country_code,name,timezone,currency,lat,lng,zoom,enabled) values('stagetown','GB','Stagetown','Europe/London','GBP',52,-1,13,false);
do $$
declare r jsonb; src ezjobs.sources; batch jsonb;
begin
 select * into src from ezjobs.sources where enabled and lease_expires_at is null order by id limit 1;
 batch:=jsonb_build_array(jsonb_build_object('provider',src.provider,'slug',src.slug,'company',src.company_id,'name','x','locations','[{"city":"stagetown","lat":52,"lng":-1}]'::jsonb,'regions','{}'::jsonb));
 r:=ezjobs.intake_boards(batch);
 perform test_assert(r->'skipped'->0->>'reason'='city not open','Closed city refused '||r::text);
 r:=ezjobs.intake_boards(jsonb_set(batch,'{0,stage}','true'));
 perform test_assert(exists(select from ezjobs.source_offices so join ezjobs.offices o on o.id=so.office_id where so.source_id=src.id and o.city_id='stagetown'),'Existing board staged '||r::text);
 r:=ezjobs.intake_boards('[{"provider":"greenhouse","slug":"stagenew","company":"stage-new","name":"Stage New","stage":true,"locations":[{"city":"stagetown","lat":52,"lng":-1}],"regions":{}}]');
 perform test_assert(r->'skipped'->0->>'reason'='board not registered' and not exists(select from ezjobs.companies where id='stage-new'),'New board refused '||r::text);
end $$;
rollback;
