begin;
-- Isolate this employer from workspace fixtures in the temporary test database.
update ezjobs.jobs set status='closed' where company_id='monzo';
insert into ezjobs.sources(id,company_id,provider,slug,provenance,next_poll_at,last_ok_at)
 values('greenhouse:dates','monzo','greenhouse','dates','Test fixture',now(),now());
insert into ezjobs.source_offices(source_id,office_id) values ('greenhouse:dates','london-monzo');
insert into ezjobs.jobs(id,company_id,title,team,workplace,location_label,description,search_text,source_provider,
 source_board,source_job_id,source_url,published_at,posted_precision,fetched_at,status)
select 'dates-'||n,'monzo','Systems Engineer '||case when n=12 then 1 else n end,'Engineering',
 case when n=5 then 'Remote' else 'Hybrid' end,'London',
 case when n=8 then '' else repeat('Build systems for payments ',15) end,
 'monzo systems engineer london','greenhouse','dates',n::text,'https://example.org/jobs/'||n,
 now()-age,precision_key,case when n=9 then now()-interval '40 hours' else now() end,
 case when n=10 then 'closed' else 'open' end
from (values (1,interval '30 min','exact'),(2,interval '1 day','exact'),(3,interval '3 hours','unknown'),
 (4,interval '25 days','exact'),(5,interval '45 days','exact'),(6,interval '45 days 1 second','exact'),
 (7,interval '22 days','unknown'),(8,interval '30 days','exact'),(9,interval '24 days','exact'),
 (10,interval '26 days','exact'),(11,interval '22 days','day'),(12,interval '35 days','exact'),
 (13,interval '-2 hours','exact')) t(n,age,precision_key);
insert into ezjobs.job_offices(job_id,office_id) select id,'london-monzo' from ezjobs.jobs where source_board='dates';
select ezjobs.group_listings('greenhouse','dates');
do $$
declare opts jsonb:='{"city":"world","company":"monzo","facets":true}'; page jsonb; slice jsonb; key text;
begin
 page:=public.ezjobs_search(opts);
 perform test_assert((page->>'total')::integer=5 and page#>'{facets,posted}'=
  '{"hour":1,"1":2,"3":2,"7":2,"14":2,"21":3,"30":4,"45":5}'::jsonb,'Exact boundaries, Spotted and duplicate suppression');
 for key in select jsonb_object_keys(page#>'{facets,posted}') loop
   slice:=public.ezjobs_search(opts||jsonb_build_object('posted_days',key));
   perform test_assert(slice->'total'=page#>array['facets','posted',key] and slice->'total'=
    public.ezjobs_search((opts-'facets')||jsonb_build_object('posted_days',key))->'total','Facet and non-facet match '||key);
 end loop;
 perform test_assert(public.ezjobs_search(opts||'{"query":"systems"}')->>'total'='5','Older titles are searchable without retained vectors');
 slice:=public.ezjobs_search(opts||'{"posted_days":30,"workplace":"Remote"}');
 perform test_assert(slice->>'total'='0' and slice#>>'{facets,posted,45}'='1' and slice#>>'{facets,work,Hybrid}'='4','Independent facets');
 slice:=public.ezjobs_search(opts||'{"limit":4}');
 perform test_assert(public.ezjobs_search(opts||jsonb_build_object('cursor',slice->'next_cursor'))#>>'{items,0,id}'='dates-5','Older page and cursor match');
 perform test_assert(public.ezjobs_map('{"city":"london","posted_days":30,"company":"monzo"}')->>'roles'='4','Local map window');
 perform test_assert((select sum((g->>5)::integer)=5 and sum((g->>5)::integer) filter(where (g->>6)::integer<=21)=3
 from json_array_elements(public.ezjobs_atlas()->'groups') g where g->>0='monzo'),'Map buckets agree');
 perform test_assert(public.ezjobs_job_page('dates-5') is not null and public.ezjobs_job_page('dates-8') is null,'Extended previews are bounded');
 perform test_assert((select count(*)=3 from ezjobs._eligible('{"city":"world","company":"monzo"}')),'Separate fresh baseline');
 update ezjobs.sources set empty_observations=1 where id='greenhouse:dates';
 perform test_assert(public.ezjobs_search(opts)->>'total'='3' and public.ezjobs_job_page('dates-5') is null,'Empty board pending confirmation');
 update ezjobs.sources set empty_observations=0,last_ok_at=now()-interval '25 hours' where id='greenhouse:dates';
 perform test_assert(public.ezjobs_search(opts)->>'total'='3','Older roles require a recent board check');
end $$;
rollback;
