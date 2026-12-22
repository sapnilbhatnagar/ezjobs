begin;
select test_assert(not has_function_privilege('anon','public.ezjobs_directory_snapshot(timestamptz,integer)','execute')
 and not has_function_privilege('authenticated','public.ezjobs_directory_snapshot(timestamptz,integer)','execute')
 and not has_function_privilege('service_role','ezjobs.refresh_directory()','execute')
 and not has_table_privilege('service_role','ezjobs.directory_parts','select'),'Directory cache permissions');
select test_assert(public.ezjobs_directory_snapshot(null,0) is null,'Cold miss before activation');
insert into ezjobs.sources(id,company_id,provider,slug,provenance,next_poll_at)
 values('greenhouse:warm','monzo','greenhouse','warm','Test fixture',now());
insert into ezjobs.source_offices(source_id,office_id) values ('greenhouse:warm','london-monzo');
do $$
declare l uuid; page json; n int; previous tid;
begin
 l:=(public.ezjobs_claim_sources(1,array['greenhouse:warm'])->0->>'lease')::uuid;
 perform public.ezjobs_reconcile_source('greenhouse:warm',l,jsonb_build_array(
 '{"id":"directory-test","source_job_id":"1","source_url":"https://job-boards.greenhouse.io/warm/jobs/1","title":"Engineer","team":"Engineering","department":"","workplace":"Hybrid","seniority":"Senior","location_label":"London","search_text":"engineer","posted_precision":"exact","office_ids":["london-monzo"]}'::jsonb
 ||jsonb_build_object('published_at',now()-interval '1 day','description',repeat('Private role details ',32))),1,now(),gen_random_uuid());
 n:=ezjobs.refresh_directory();
 page:=public.ezjobs_directory_snapshot(null,0);
 perform test_assert(n>0 and (page->'rows')::text=public.ezjobs_directory_rows(now(),null,null)::text,'Matches live page');
 perform test_assert(json_array_length(page->'cities')>0 and page::text not like '%Private role details%' and page::text not like '%greenhouse.io/warm%','Metadata only');
 select ctid into previous from ezjobs.directory_parts where part=0;
 perform ezjobs.refresh_directory();
 perform test_assert(previous=(select ctid from ezjobs.directory_parts where part=0),'Unchanged part not rewritten');
 perform test_assert(public.ezjobs_directory_snapshot(now()-interval '1 min',1) is null,'No mixed generations');
 update ezjobs.directory_version set built=now()-interval '70 minutes';
 perform test_assert(public.ezjobs_directory_snapshot(null,0) is not null,'Keep an hourly snapshot');
 update ezjobs.directory_version set built=now()-interval '76 minutes';
 perform test_assert(public.ezjobs_directory_snapshot(null,0) is null,'Ignore expired snapshot');
end $$;
rollback;
