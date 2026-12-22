begin;
select test_assert(not has_function_privilege('anon','public.ezjobs_role_texts(text[])','execute')
 and not has_function_privilege('authenticated','public.ezjobs_role_texts(text[])','execute')
 and has_function_privilege('service_role','public.ezjobs_role_texts(text[])','execute'),'Only the server reads role texts');
insert into ezjobs.sources(id,company_id,provider,slug,provenance,next_poll_at)
 values('greenhouse:texts','monzo','greenhouse','texts','Test fixture',now());
insert into ezjobs.source_offices(source_id,office_id) values ('greenhouse:texts','london-monzo');
do $$
declare l uuid; page jsonb;
begin
 l:=(public.ezjobs_claim_sources(1,array['greenhouse:texts'])->0->>'lease')::uuid;
 perform public.ezjobs_reconcile_source('greenhouse:texts',l,jsonb_build_array(
  '{"id":"texts-1","source_job_id":"41","source_url":"https://job-boards.greenhouse.io/texts/jobs/41","title":"Engineer","team":"Engineering","department":"","workplace":"Hybrid","seniority":"Senior","location_label":"London, UK","search_text":"engineer","posted_precision":"exact","office_ids":["london-monzo"]}'::jsonb
  ||jsonb_build_object('published_at',now()-interval '1 day','description',repeat('The whole advert ',32))),1,now(),gen_random_uuid());
 page:=public.ezjobs_role_texts(array['texts-1','nobody']);
 perform test_assert(jsonb_array_length(page)=1 and page->0->>0='texts-1' and page->0->>2='41' and page->0->>3='London, UK'
  and page->0->>5 like 'The whole advert%','Returns the text of an open role by id');
 update ezjobs.jobs set status='closed' where id='texts-1';
 perform test_assert(public.ezjobs_role_texts(array['texts-1'])='[]'::jsonb,'Leaves out a closed role');
end $$;
rollback;
