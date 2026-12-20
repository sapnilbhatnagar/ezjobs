begin;
select test_assert(not has_function_privilege('anon','ezjobs.review_market(text,boolean)','execute')
 and not has_function_privilege('authenticated','ezjobs.review_market(text,boolean)','execute')
 and not has_function_privilege('service_role','ezjobs.review_market(text,boolean)','execute'),'Operator-only market review');
do $$
declare
 b jsonb:='[{"provider":"ashby","slug":"launch-test","company":"launch-test","name":"Launch test","create_board":true,"stage":true,"locations":[{"city":"madrid","lat":40.43,"lng":-3.69}]}]';
begin
 begin
  perform ezjobs.queue_reviewed_coverage(b);
  raise exception 'New board staged';
 exception when others then if sqlerrm not like 'Unsupported location%' then raise; end if; end;
 insert into ezjobs.companies(id,name,website)
 select 'launch-'||n,'Launch '||n,'https://example.com' from generate_series(1,10) n;
 insert into ezjobs.sources(id,company_id,provider,slug,provenance)
 select 'ashby:launch-'||n,'launch-'||n,'ashby','launch-'||n,'Local test' from generate_series(1,10) n;
 b:=jsonb_set(b,'{0,create_board}','false');
 for i in 1..10 loop
  b:=jsonb_set(jsonb_set(b,'{0,company}',to_jsonb('launch-'||i)),'{0,slug}',to_jsonb('launch-'||i));
  perform ezjobs.queue_reviewed_coverage(b);
 end loop;
 perform test_assert(not (select enabled from ezjobs.cities where id='madrid'),'Staging stays private');
 insert into ezjobs.jobs(id,company_id,title,workplace,description,source_provider,source_board,source_job_id,source_url,published_at,posted_precision,location_scope)
 select 'launch-role-'||n,'launch-'||(1+(n-1)%10),'Analyst '||n,'Hybrid',repeat('About this role ',20),
 'ashby','launch-'||(1+(n-1)%10),n::text,'https://example.com/'||n,now(),'exact',case when n=30 then 'country' else 'city' end from generate_series(1,30) n;
 insert into ezjobs.job_offices(job_id,office_id)
 select 'launch-role-'||n,'madrid-launch-'||(1+(n-1)%10) from generate_series(1,30) n;
 perform test_assert((select roles=29 and employers=10 and not enabled from ezjobs.review_market('madrid')),'National roles do not qualify');
 begin
  perform ezjobs.review_market('madrid',true);
  raise exception 'Thin city published';
 exception when others then if sqlerrm <> 'Insufficient verified coverage' then raise; end if; end;
 update ezjobs.jobs set location_scope='city' where id='launch-role-30';
 perform test_assert((select roles=30 and employers=10 and not enabled from ezjobs.review_market('madrid')),'Dry run stays private');
 perform test_assert((select enabled from ezjobs.review_market('madrid',true)),'Verified market opens');
end $$;
rollback;
