-- Technology roles: by employer, by title, in every count, and equal on the fast and the full path.
do $$
declare page jsonb; wide jsonb; place jsonb; before bigint;
begin
 perform test_assert(ezjobs.tech_title('Senior Software Engineer') and ezjobs.tech_title('IT Support Analyst') and ezjobs.tech_title('.NET Developer')
  and not ezjobs.tech_title('Business Development Manager') and not ezjobs.tech_title('Is it you? Barn Assistant'),'Technology titles');
 perform test_assert(not has_table_privilege('anon','ezjobs.tech_companies','select') and not has_table_privilege('authenticated','ezjobs.tech_companies','select')
  and not has_function_privilege('anon','ezjobs._matches(jsonb)','execute'),'Technology answers stay private');
end $$;
insert into ezjobs.companies(id,name,website,mark) values('tech-first-saas','Tech First SaaS','https://example.org','T'),('tech-first-farm','Tech First Farm','https://example.org','F');
insert into ezjobs.tech_companies values('tech-first-saas');
insert into ezjobs.sources(id,company_id,provider,slug,provenance,next_poll_at,last_ok_at) values
 ('greenhouse:tfsaas','tech-first-saas','greenhouse','tfsaas','Test fixture',now(),now()),('greenhouse:tffarm','tech-first-farm','greenhouse','tffarm','Test fixture',now(),now());
insert into ezjobs.jobs(id,company_id,title,team,workplace,location_label,description,search_text,source_provider,source_board,source_job_id,source_url,published_at,posted_precision,fetched_at,status,listing_country,location_scope)
select 'tech-first-'||n,firm,title,'Operations',work,'United Kingdom',repeat('Work with our team ',20),'work','greenhouse',board,n::text,'https://example.org/tech/'||n,now()-n*interval '1 hour','exact',now(),'open','GB','regional'
from (values (1,'tech-first-saas','tfsaas','Account Executive','Remote'),(2,'tech-first-farm','tffarm','Data Engineer','Hybrid'),(3,'tech-first-farm','tffarm','Estate Manager','Remote')) t(n,firm,board,title,work);
do $$
declare page jsonb; wide jsonb; opts jsonb; ids text;
begin
 foreach opts in array array['{"city":"country:GB","facets":true,"limit":100}'::jsonb,'{"city":"country:GB","facets":true,"limit":100,"located_only":false}','{"city":"country:GB","facets":true,"limit":100,"query":"work"}'] loop
  page:=public.ezjobs_search(opts||'{"tech_only":true}'); wide:=public.ezjobs_search(opts);
  select string_agg(i->>'id',',' order by i->>'id') into ids from jsonb_array_elements(page->'items') i where i->>'id' like 'tech-first-%';
  perform test_assert(ids='tech-first-1,tech-first-2','Technology employer or title '||opts::text);
  perform test_assert(page->'facets'->'industry'=wide->'facets'->'industry' and page->>'total'=page->'facets'->'industry'->>'tech' and wide->>'total'=wide->'facets'->'industry'->>'all','Both counts '||opts::text);
  perform test_assert(page->'facets'->'work'->>''=page->>'total' and page->'facets'->'posted'->>'45'=page->>'total','Counts follow the choice');
 end loop;
 perform test_assert((public.ezjobs_search('{"city":"country:GB","facets":true,"tech_only":true,"workplace":"Remote"}')->'facets'->'industry'->>'all')::int
  =(public.ezjobs_search('{"city":"country:GB","workplace":"Remote"}')->>'total')::int,'The count follows the workplace');
 update ezjobs.jobs set title='Platform Engineer' where id='tech-first-3';
 perform test_assert((select tech_title from ezjobs.browse_facts where id='tech-first-3'),'A new title is read again');
 update ezjobs.jobs set title='Estate Manager',fetched_at=now() where id='tech-first-3';
 perform test_assert(not (select tech_title from ezjobs.browse_facts where id='tech-first-3'),'And again');
 update ezjobs.browse_facts set tech_title=null where id='tech-first-2';
 update ezjobs.jobs set fetched_at=now() where id='tech-first-2';
 perform test_assert((select tech_title from ezjobs.browse_facts where id='tech-first-2'),'A refresh fills an empty answer');
 perform test_assert((select count(*)=2 from json_array_elements(public.ezjobs_atlas()->'groups') g where g->>0 like 'tech-first-%' and g->>7='1')
  and (select count(*)=1 from json_array_elements(public.ezjobs_atlas()->'groups') g where g->>0='tech-first-farm' and g->>7='0'),'The map tells them apart');
end $$;
delete from ezjobs.jobs where id like 'tech-first-%'; delete from ezjobs.sources where id in ('greenhouse:tfsaas','greenhouse:tffarm'); delete from ezjobs.companies where id like 'tech-first-%';
