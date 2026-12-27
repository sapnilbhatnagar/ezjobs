-- Force the equivalent generic path by spelling out a false filter. Compare
-- complete JSON in the same transaction, including hours, facets and cursors.
begin;
create function pg_temp.assert_browse() returns void language plpgsql as $$
declare scope text; opts jsonb; page jsonb; generic jsonb; filters jsonb; places jsonb; health jsonb;
begin
 places:=public.ezjobs_geographies();
 health:=public.ezjobs_health();
 update ezjobs.browse_progress set ready=false where singleton;
 perform test_assert((select h->'catalogue'=health->'catalogue' and h->'days'=health->'days' from public.ezjobs_health() h),
   'Health and its daily counts match with and without the browse facts');
 perform test_assert((health#>>'{catalogue,fresh_roles}')::int=(
   select count(*) from ezjobs._matches('{"city":"world","tech_only":false,"posted_days":21,"located_only":false}')),
   'Health covers all industries worldwide for exactly 21 days');
 -- Only the fast list knows how many of a city's roles are technology.
 perform test_assert((select coalesce(jsonb_agg(e-'tech' order by n),'[]') from jsonb_array_elements(places) with ordinality x(e,n))=public.ezjobs_geographies(),'Compact city and regional counts match live');
 update ezjobs.browse_progress set ready=true where singleton;
 foreach scope in array array['world','london','country:GB','country:DE','nowhere'] loop
   for filters in select value from jsonb_array_elements('[{},{"posted_days":21},{"posted_days":"hour"},{"workplace":"Remote"},{"tech_only":true},{"tech_only":true,"workplace":"Hybrid","posted_days":14},{"posted_days":30,"facets":false}]') loop
     opts:=jsonb_build_object('city',scope,'facets',true,'limit',1)||filters;
     page:=public.ezjobs_search(opts);
     generic:=public.ezjobs_search(opts||'{"located_only":false}');
     perform test_assert(page=generic,'Browse matches live '||opts::text);
     if page->>'next_cursor' is not null then
       opts:=opts||jsonb_build_object('cursor',page->'next_cursor');
       perform test_assert(public.ezjobs_search(opts)=public.ezjobs_search(opts||'{"located_only":false}'),'Cursor '||scope);
     end if;
   end loop;
   perform test_assert(public.ezjobs_map(opts)=public.ezjobs_map(opts||'{"located_only":false}'),'Map '||scope);
   page:=public.ezjobs_pulse(scope);
   update ezjobs.browse_progress set ready=false where singleton;
   perform test_assert(public.ezjobs_pulse(scope)=page,'Pulse '||scope);
   update ezjobs.browse_progress set ready=true where singleton;
 end loop;
end $$;
insert into ezjobs.sources(id,company_id,provider,slug,provenance,next_poll_at,last_ok_at)
 values('greenhouse:facts','monzo','greenhouse','facts','Test fixture',now(),now());
insert into ezjobs.jobs(id,company_id,title,team,workplace,location_label,description,search_text,
 source_provider,source_board,source_job_id,source_url,published_at,posted_precision,fetched_at,status)
select 'facts-'||n,'monzo','Software Engineer '||n,'Engineering','Hybrid','London',
 repeat('Build systems for payments ',15),'systems engineer','greenhouse','facts',n::text,
 'https://example.org/jobs/'||n,now()-age,precision_key,now(),'open'
from (values (1,interval '30 min','exact'),(2,interval '1 day','day'),(3,interval '3 hours','unknown'),
 (4,interval '25 days','exact'),(5,interval '45 days','exact'),(6,interval '46 days','exact'),
 (7,interval '22 days','unknown')) t(n,age,precision_key);
insert into ezjobs.job_offices(job_id,office_id) select id,'london-monzo' from ezjobs.jobs where source_board='facts';
-- A second city can be disabled while London still qualifies.
insert into ezjobs.job_offices(job_id,office_id) values('facts-1','berlin-monzo');
-- Simulate cold unlogged tables in the disposable test database.
truncate ezjobs.browse_facts,ezjobs.browse_progress;
do $$
declare token uuid:=gen_random_uuid();
begin
 perform test_assert(not has_function_privilege('authenticated','public.ezjobs_warm_browse(uuid)','execute')
 and not has_table_privilege('anon','ezjobs.browse_facts','select'),'Private projection');
 perform test_assert(public.ezjobs_bulk_slot(token,'expand'),'Warmup requires a lease');
 loop exit when (public.ezjobs_warm_browse(token)->>'ready')::boolean; end loop;
 perform test_assert(public.ezjobs_bulk_slot(token,'release'),'Release warmup');
 perform pg_temp.assert_browse();
 update ezjobs.jobs set status='closed' where id='facts-1';
 update ezjobs.jobs set fetched_at=now()-interval '40 hours' where id='facts-4';
 update ezjobs.jobs set description='' where id='facts-5';
 update ezjobs.jobs set workplace='Remote' where id='facts-2';
 perform pg_temp.assert_browse();
 update ezjobs.jobs set status='open' where id='facts-1';
 update ezjobs.jobs set published_at=now(),repeated_listing=false where id='facts-6';
 update ezjobs.jobs set repeated_listing=true where id='facts-2';
 delete from ezjobs.job_offices where job_id='facts-3';
 update ezjobs.jobs set listing_country='DE',location_scope='regional' where id='facts-3';
 perform pg_temp.assert_browse();
 update ezjobs.sources set enabled=false where slug='facts';
 perform pg_temp.assert_browse();
 update ezjobs.sources set enabled=true,last_ok_at=now()-interval '25 hours' where slug='facts';
 update ezjobs.cities set enabled=false where id='london';
 perform pg_temp.assert_browse();
end $$;
rollback;
