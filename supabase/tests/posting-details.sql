begin;
select test_assert(not has_function_privilege('anon','public.ezjobs_pending_descriptions(text[])','execute')
 and not has_function_privilege('authenticated','public.ezjobs_attach_descriptions(jsonb)','execute')
 and has_function_privilege('service_role','public.ezjobs_attach_descriptions(jsonb)','execute'),'Only the collector can attach text');
insert into ezjobs.sources(id,company_id,provider,slug,provenance,next_poll_at)
 values('smartrecruiters:detail','monzo','smartrecruiters','detail','Test fixture',now());
insert into ezjobs.source_offices(source_id,office_id) values ('smartrecruiters:detail','london-monzo');
do $$
declare
 s text:='smartrecruiters:detail'; token uuid; sample jsonb;
 job jsonb:='[{"id":"detail-01","title":"Software Engineer","team":"Engineering","department":"","workplace":"Hybrid","seniority":"Senior","location_label":"London","description":"","search_text":"engineer","source_job_id":"123","source_url":"https://jobs.smartrecruiters.com/detail/123","posted_precision":"exact","office_ids":["london-monzo"]}]';
 raw_text text:=repeat('Testing deployable platforms. ',12);
begin
 job:=jsonb_set(job,'{0,published_at}',to_jsonb(now()-interval '1 day'));
 token:=(public.ezjobs_claim_sources(1,array[s])->0->>'lease')::uuid;
 perform public.ezjobs_reconcile_source(s,token,job,1,now(),gen_random_uuid());
 sample:=public.ezjobs_pending_descriptions(array[s]);
 perform test_assert(jsonb_array_length(sample)=1 and public.ezjobs_pending_descriptions(array['other'])='[]'::jsonb,'Only this board');
 perform test_assert(public.ezjobs_detail_batch(array[s],'{}')=sample and
   public.ezjobs_detail_batch(array[s],array['detail-01'])='[]'::jsonb,'Advance beyond skipped details');
 sample:=jsonb_set(sample,'{0,description}',to_jsonb(raw_text));
 perform test_assert(public.ezjobs_attach_descriptions(jsonb_set(sample,'{0,title}','"Other"'))=0,'Do not overwrite a changed title');
 perform test_assert(public.ezjobs_attach_descriptions(jsonb_set(sample,'{0,published_at}',to_jsonb(now())))=0,'Reject a repost');
 update ezjobs.jobs set fetched_at=now()-interval '2 hours' where id='detail-01';
 perform test_assert(public.ezjobs_attach_descriptions(sample)=1,'Verified detail accepted');
 perform test_assert(public.ezjobs_attach_descriptions(sample)=0,'Replay cannot update stored text');
 perform test_assert((select fetched_at=now()-interval '2 hours' and keywords and ezjobs.search_words(search_text,description) @@ plainto_tsquery('english','deployable') from ezjobs.jobs where id='detail-01'),'Enrichment indexes content without confirming a board');
 update ezjobs.sources set next_poll_at=now() where id=s;
 token:=(public.ezjobs_claim_sources(1,array[s])->0->>'lease')::uuid;
 perform public.ezjobs_reconcile_source(s,token,jsonb_set(job,'{0,team}','"Product"'),1,now(),gen_random_uuid());
 perform test_assert((select description=raw_text and team='Product' from ezjobs.jobs where id='detail-01'),'A changed team on a summary-only read keeps verified text');
 update ezjobs.sources set next_poll_at=now() where id=s;
 token:=(public.ezjobs_claim_sources(1,array[s])->0->>'lease')::uuid;
 perform public.ezjobs_reconcile_source(s,token,jsonb_set(job,'{0,title}','"Developer"'),1,now(),gen_random_uuid());
 perform test_assert((select description='' from ezjobs.jobs where id='detail-01'),'A repurposed listing must reverify');
 update ezjobs.jobs set status='closed' where id='detail-01';
 perform test_assert(public.ezjobs_attach_descriptions(jsonb_set(sample,'{0,title}','"Developer"'))=0 and public.ezjobs_pending_descriptions(array[s])='[]'::jsonb,'Closed roles stay closed');
end $$;
rollback;
