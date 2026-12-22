\set ON_ERROR_STOP on
\o /dev/null
begin;
insert into auth.users(id,email) values('20000000-0000-4000-8000-000000000001','kept-a@example.invalid'),('20000000-0000-4000-8000-000000000002','kept-b@example.invalid');
create function pg_temp.role(p_id text,p_more jsonb default '{}') returns jsonb language sql as $$
 select jsonb_build_object('id',p_id,'title','Data Analyst','team','Engineering','workplace','Hybrid','seniority','Not stated','salary_min',50000,'salary_max',60000,'currency','EUR',
  'location_label','Troll, Antarctica','listing_country','AQ','country_name','Antarctica','excerpt','Preview','source_url','https://careers.example.com/1','published_at',now()-interval '2 days','posted_precision','day',
  'company',jsonb_build_object('id','keptco','name','Keptco','website','https://careers.example.com','mark','KE'))||p_more $$;
select test_assert(not exists(select from (values('anon'),('authenticated')) r(r) where has_function_privilege(r,'public.ezjobs_keep_role(uuid,jsonb)','EXECUTE')
 or has_table_privilege(r,'ezjobs.kept_roles','SELECT')),'Only the server can keep a role');

select (public.ezjobs_search('{"city":"world"}')->>'total')::int as before \gset
select count(*) as facts from ezjobs.browse_facts \gset
select public.ezjobs_keep_role('20000000-0000-4000-8000-000000000001',pg_temp.role('keptco-x0123456789ab'));
select public.ezjobs_keep_role('20000000-0000-4000-8000-000000000001',pg_temp.role('keptco-x0123456789ab',jsonb_build_object('title','Changed')));
select public.ezjobs_keep_role('20000000-0000-4000-8000-000000000002',pg_temp.role('keptco-x0123456789ab'));
select test_assert((select count(*)=1 and min(title)='Data Analyst' from ezjobs.jobs where company_id='keptco'),'A role is stored once and never rewritten by a later save');
select test_assert((select count(*)=2 from ezjobs.kept_roles),'Each person who kept it is recorded');
select test_assert((public.ezjobs_search('{"city":"world"}')->>'total')::int=:before and (select count(*)=:facts from ezjobs.browse_facts)
 and public.ezjobs_atlas()::text not like '%keptco%' and public.ezjobs_directory_rows(now(),null,null)::text not like '%keptco%','A kept role never joins search, maps, the Directory or counts');
select test_assert((select not enabled from ezjobs.countries where code='AQ'),'A new country stays hidden');

-- The normal account functions then treat it like any other role.
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',true), set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
set role authenticated;
select public.ezjobs_set_saved('keptco-x0123456789ab','top',true,gen_random_uuid());
select test_assert(public.ezjobs_workspace()#>>'{items,0,job,title}'='Data Analyst' and public.ezjobs_workspace()#>>'{items,0,application,stage}'='Prioritised','A kept role can be saved and tracked');
reset role;

do $$begin
 begin perform public.ezjobs_keep_role('20000000-0000-4000-8000-00000000000f',pg_temp.role('keptco-x0123456789ac'));raise exception 'Expected an account refusal';exception when sqlstate '42501' then null;end;
 begin perform public.ezjobs_keep_role('20000000-0000-4000-8000-000000000001',pg_temp.role('greenhouse-monzo-1'));raise exception 'Expected an identity refusal';exception when sqlstate '22023' then null;end;
 begin perform public.ezjobs_keep_role('20000000-0000-4000-8000-000000000001',pg_temp.role('keptco-x0123456789ad','{"source_url":"javascript:1"}'));raise exception 'Expected a link refusal';exception when check_violation then null;end;
end $$;

-- One account cannot fill the database.
do $$begin
 for i in 1..99 loop perform public.ezjobs_keep_role('20000000-0000-4000-8000-000000000001',pg_temp.role('keptco-x'||lpad(to_hex(i),12,'0')));end loop;
 begin perform public.ezjobs_keep_role('20000000-0000-4000-8000-000000000001',pg_temp.role('keptco-xffffffffffff'));raise exception 'Expected a daily limit';exception when sqlstate 'PT429' then null;end;
end $$;

-- Age closes a kept role. History stays with whoever saved it, and an unsaved copy is cleared later.
update ezjobs.jobs set published_at=now()-interval '46 days' where id in ('keptco-x0123456789ab','keptco-x000000000001');
update ezjobs.kept_roles set kept_at=now()-interval '30 days' where job_id in ('keptco-x0123456789ab','keptco-x000000000001');
select public.ezjobs_maintain(500);
select test_assert((select count(*)=2 from ezjobs.jobs where company_id='keptco' and status='closed'),'Only old kept roles close');
update ezjobs.jobs set updated_at=now()-interval '31 days' where company_id='keptco' and status='closed';
select public.ezjobs_maintain(500);
select test_assert(exists(select from ezjobs.jobs where id='keptco-x0123456789ab') and not exists(select from ezjobs.jobs where id='keptco-x000000000001')
 and not exists(select from ezjobs.kept_roles where job_id='keptco-x000000000001'),'Saved history stays, an unsaved copy goes');
rollback;
