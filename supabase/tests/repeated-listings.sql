begin;
-- Actual feed reconciliation drives the flag. Neither a closure nor a title
-- collision can bury an unrelated vacancy or destroy an old application URL.
insert into ezjobs.sources(id,company_id,provider,slug,provenance,next_poll_at)
 values('greenhouse:repeat','monzo','greenhouse','repeat','Test fixture',now());
insert into ezjobs.source_offices(source_id,office_id) values ('greenhouse:repeat','london-monzo');
do $$
declare
 s text:='greenhouse:repeat'; l uuid;
 template jsonb:='{"title":"Reporting Engineer","team":"Engineering","department":"","workplace":"Hybrid","seniority":"Senior","location_label":"London","search_text":"engineer","posted_precision":"exact","office_ids":["london-monzo"]}';
 jobs jsonb;
begin
 select jsonb_agg(template||jsonb_build_object('id','repeat-'||n,'source_job_id',n::text,
   'source_url','https://job-boards.greenhouse.io/repeat/jobs/'||n,
   'description',case n when 3 then repeat('Different job ',32) when 6 then '' when 7 then '' else repeat('Build reporting tools ',32) end,
   'workplace',case n when 4 then 'Remote' else 'Hybrid' end,
   'location_label',case n when 5 then 'London Bridge' else 'London' end,
   'published_at',now()-make_interval(days=>8-n)) order by n)
 into jobs from generate_series(1,7) n;
 l:=(public.ezjobs_claim_sources(1,array[s])->0->>'lease')::uuid;
 perform public.ezjobs_reconcile_source(s,l,jobs,7,now(),gen_random_uuid());
 perform test_assert((select array_agg(id)=array['repeat-1'] from ezjobs.jobs where source_board='repeat' and repeated_listing),'Only a full listing match is grouped');
 perform test_assert((select count(*)=6 from ezjobs._eligible('{"city":"london"}') where id like 'repeat-%'),'Discovery shows one representative');
 perform test_assert((public.ezjobs_job_page('repeat-1')->'role'->>'id')='repeat-1','Direct public preview preserved');
 perform test_assert(public.ezjobs_job_page('repeat-1')->'rows' @> '[{"id":"repeat-1","repeated_listing":true}]'::jsonb,
   'The search renderer can recognise a duplicate without hiding its preview');
 perform test_assert((public.ezjobs_job('repeat-1')->>'source_url') like '%/jobs/1','Original application link preserved');
 perform test_assert(ezjobs.group_listings('greenhouse','repeat')=0,'Repeated checks do not rewrite matching rows');
 update ezjobs.sources set next_poll_at=now() where id=s;
 l:=(public.ezjobs_claim_sources(1,array[s])->0->>'lease')::uuid;
 perform public.ezjobs_reconcile_source(s,l,jobs-1,6,now(),gen_random_uuid());
 perform test_assert((select count(*)=6 from ezjobs._eligible('{"city":"london"}') where id like 'repeat-%'),'The other posting returns on closure');
 perform test_assert((select not repeated_listing and status='open' from ezjobs.jobs where id='repeat-1'),'Earlier posting remains usable');
 perform test_assert(public.ezjobs_job_page('repeat-1')->'rows' @> '[{"id":"repeat-1","repeated_listing":false}]'::jsonb,
   'The remaining active role becomes indexable again');
end $$;
rollback;
