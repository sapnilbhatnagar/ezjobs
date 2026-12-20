-- Separate discovery from ATS status. Existing application records, paid
-- access, saved job IDs and employer links retain both source identities.
set lock_timeout='2s';
alter table ezjobs.jobs add column repeated_listing boolean not null default false;
create function ezjobs.group_listings(p_provider text,p_board text)
returns integer language plpgsql security invoker set search_path='' as $$
declare changed integer;
begin
 -- Read large descriptions only for genuine title/location collisions on
 -- this board. Compare the full text and terms, never a title alone.
 with candidates as materialized (
   select j.id,j.repeated_listing,lower(btrim(j.title)) as title_key,j.location_label,
     count(*) over(partition by lower(btrim(j.title)),j.location_label) as copies
   from ezjobs.jobs j
   where j.source_provider=p_provider and j.source_board=p_board and j.status='open'
     and not j.is_illustrative and j.professional_role and j.published_at>=now()-interval '21 days'
     and j.published_at<=now() and j.fetched_at>=now()-interval '3 days'
 ), ranked as materialized (
   select j.id,row_number() over(
     partition by j.company_id,c.title_key,c.location_label,j.location_scope,j.workplace,
       j.team,j.department,j.seniority,j.salary_min,j.salary_max,j.currency,j.description
     order by j.published_at desc,j.id
   )>1 as repeated
   from candidates c join ezjobs.jobs j on j.id=c.id
   where c.copies>1 and c.location_label<>'' and octet_length(j.description)>=200
 ), flags as materialized (
   select id,repeated_listing,id in (select id from ranked where repeated) as desired
   from candidates
 )
 update ezjobs.jobs t set repeated_listing=f.desired
 from flags f where t.id=f.id and f.repeated_listing<>f.desired;
 get diagnostics changed=row_count;
 return changed;
end $$;
revoke all on function ezjobs.group_listings(text,text) from public,anon,authenticated,service_role;

do $$
declare
 fn record; body text; expr text; changed integer:=0;
begin
 for fn in select p.oid,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where (n.nspname='ezjobs' and p.proname in ('_eligible','search_jobs','search_catalogue','review_market'))
    or (n.nspname='public' and p.proname in ('ezjobs_geographies','ezjobs_admin_geographies',
     'ezjobs_job_page','ezjobs_directory_batch','ezjobs_directory_rows','ezjobs_public_directory',
     'ezjobs_health','ezjobs_atlas','ezjobs_admin_activity'))
 loop
   body:=pg_get_functiondef(fn.oid);
   if regexp_count(body,'j\.professional_role')<>1 then raise exception 'Unknown listing rule %',fn.proname; end if;
   -- Direct links to a repeat still work. Do not recommend it as a related job.
   expr:=case when fn.proname='ezjobs_job_page' then '(not j.repeated_listing or j.id=p_id)'
         else 'not j.repeated_listing' end;
   execute replace(body,'j.professional_role','j.professional_role and '||expr);
   changed:=changed+1;
 end loop;
 if changed<>13 then raise exception 'Expected 13 surfaces'; end if;

 body:=pg_get_functiondef('public.ezjobs_reconcile_source(text,uuid,jsonb,integer,timestamptz,uuid,text,integer,jsonb)'::regprocedure);
 if strpos(body,'get diagnostics closed=row_count;')=0 then raise exception 'Unknown source confirmation'; end if;
 execute replace(body,'get diagnostics closed=row_count;',
    'get diagnostics closed=row_count; perform ezjobs.group_listings(s.provider,s.slug);');

 body:=pg_get_functiondef('public.ezjobs_attach_descriptions(jsonb)'::regprocedure);
 if strpos(body,'get diagnostics n=row_count;')=0 then raise exception 'Unknown description confirmation'; end if;
 execute replace(body,'get diagnostics n=row_count;',$update$
   get diagnostics n=row_count;
   if n>0 then
     perform ezjobs.group_listings('smartrecruiters',b.board)
     from (select distinct el->>'source_board' as board from jsonb_array_elements(p_rows) el) b;
   end if;
 $update$);
end $$;
