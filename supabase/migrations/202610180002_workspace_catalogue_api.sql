-- Public RPC boundary. Catalogue tables remain inaccessible to visitors.
alter table ezjobs.jobs drop constraint jobs_workplace_check;
alter table ezjobs.jobs add constraint jobs_workplace_check check(workplace in ('Remote','Hybrid','On-site','Not stated'));
create function ezjobs._job(p_id text,p_full boolean default false) returns jsonb
language sql stable security definer set search_path='' as $$
 select pg_catalog.jsonb_build_object('id',j.id,'title',j.title,'team',j.team,'department',j.department,'workplace',j.workplace,'seniority',j.seniority,
 'salary_min',j.salary_min,'salary_max',j.salary_max,'currency',j.currency,'published_at',j.published_at,'source_url',j.source_url,
 'fetched_at',j.fetched_at,'status',j.status,'location_label',j.location_label,'excerpt',left(j.description,480),'description',case when p_full then j.description else null end,
 'company',(select pg_catalog.jsonb_build_object('id',c.id,'name',c.name,'website',c.website,'industry',c.industry,'stage',c.stage,'size',c.size,'description',c.description,'brand_color',c.brand_color,'brand_ink',c.brand_ink,'mark',c.mark) from ezjobs.companies c where c.id=j.company_id),
 'offices',(select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',o.id,'city_id',o.city_id,'area',o.area,'lat',o.lat,'lng',o.lng,'location_precision',o.location_precision)),'[]'::jsonb) from ezjobs.job_offices jo join ezjobs.offices o on o.id=jo.office_id where jo.job_id=j.id))
 from ezjobs.jobs j where j.id=p_id and not j.is_illustrative
$$;
create function public.ezjobs_geographies() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',c.id,'label',c.name,'country',co.name,'country_code',co.code,'timezone',c.timezone,'currency',c.currency,'lat',c.lat,'lng',c.lng,'zoom',c.zoom) order by c.name),'[]'::jsonb)
 from ezjobs.cities c join ezjobs.countries co on co.code=c.country_code where c.enabled and co.enabled
$$;
create function public.ezjobs_search(p_options jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
begin
 if pg_catalog.jsonb_typeof(p_options)<>'object' or pg_catalog.octet_length(p_options::text)>2500 then raise exception using errcode='22023',message='Invalid search options'; end if;
 return ezjobs.search_jobs(coalesce(p_options->>'city','london'),coalesce(p_options->>'query',''),nullif(p_options->>'team',''),nullif(p_options->>'workplace',''),(p_options->>'min_salary')::integer,coalesce(p_options->>'sort','recent'),coalesce((p_options->>'limit')::integer,40),(p_options->'cursor'->>'score')::numeric,coalesce(p_options->'cursor'->>'id',''),(p_options->>'west')::float8,(p_options->>'south')::float8,(p_options->>'east')::float8,(p_options->>'north')::float8,nullif(p_options->>'company',''));
end $$;
create function public.ezjobs_job(p_id text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if length(p_id)>180 then raise exception using errcode='22023',message='Invalid role'; end if;
 if not exists(select 1 from ezjobs.jobs j join ezjobs.job_offices jo on jo.job_id=j.id join ezjobs.offices o on o.id=jo.office_id join ezjobs.cities c on c.id=o.city_id join ezjobs.countries co on co.code=c.country_code where j.id=p_id and not j.is_illustrative and c.enabled and co.enabled) then return null; end if;
 return ezjobs._job(p_id,true);
end $$;
create function public.ezjobs_set_saved(p_job_id text,p_priority text,p_saved boolean,p_request_id uuid) returns jsonb
language sql security invoker set search_path='' as $$ select ezjobs.set_saved(p_job_id,p_priority,p_saved,p_request_id) $$;
create function public.ezjobs_update_application(p_job_id text,p_expected_version bigint,p_patch jsonb,p_request_id uuid) returns jsonb
language sql security invoker set search_path='' as $$ select ezjobs.update_application(p_job_id,p_expected_version,p_patch,p_request_id) $$;
create function public.ezjobs_workspace(p_after text default '',p_limit integer default 100) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); result jsonb; begin
 if u is null then raise exception using errcode='42501',message='Sign in to open your workspace'; end if;
 if p_limit is null or p_limit<1 or p_limit>100 or p_after is null or length(p_after)>180 then raise exception using errcode='22023',message='Invalid workspace page'; end if;
 with ids as (select job_id from ezjobs.role_preferences where user_id=u and saved union select job_id from ezjobs.applications where user_id=u),
 page as (select job_id from ids where job_id>p_after order by job_id limit p_limit+1), returned as (select job_id from page order by job_id limit p_limit)
 select pg_catalog.jsonb_build_object('items',coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('job',ezjobs._job(r.job_id),
 'preference',(select pg_catalog.jsonb_build_object('saved',p.saved,'priority',p.priority) from ezjobs.role_preferences p where p.user_id=u and p.job_id=r.job_id),
 'application',(select pg_catalog.jsonb_build_object('jobId',a.job_id,'stage',a.stage,'nextStep',a.next_step,'notes',a.notes,'followUp',coalesce(a.follow_up::text,''),'appliedAt',a.applied_at,'createdAt',a.created_at,'updatedAt',a.updated_at,'version',a.version,
 'events',(select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('at',e.at,'text',e.description) order by e.at desc,e.id desc),'[]'::jsonb) from (select at,id,description from ezjobs.application_events where user_id=u and job_id=a.job_id order by at desc,id desc limit 50) e)) from ezjobs.applications a where a.user_id=u and a.job_id=r.job_id)) order by r.job_id) from returned r),'[]'::jsonb),
 'next_cursor',case when (select count(*) from page)>p_limit then (select max(job_id) from returned) else null end,'total',(select count(*) from ids)) into result;
 return result;
end $$;
create function public.ezjobs_import_guest(p_items jsonb,p_request_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); body jsonb; cached jsonb; item jsonb; record jsonb; jid text; pri text; imported integer:=0; skipped integer:=0; result jsonb;
begin
 if u is null then raise exception using errcode='42501',message='Sign in to import your shortlist'; end if;
 if pg_catalog.jsonb_typeof(p_items)<>'array' or pg_catalog.jsonb_array_length(p_items)>100 or pg_catalog.octet_length(p_items::text)>700000 then raise exception using errcode='22023',message='Import up to 100 roles at a time'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text,48217));
 body:=pg_catalog.jsonb_build_object('operation','import','items',p_items); cached:=ezjobs._receipt(u,p_request_id,body); if cached is not null then return cached; end if;
 for item in select * from pg_catalog.jsonb_array_elements(p_items) loop
  jid:=item->>'id'; pri:=coalesce(item->>'priority','interested'); record:=item->'application';
  if pri not in ('top','interested','later') then raise exception using errcode='22023',message='Invalid priority'; end if;
  if not exists(select 1 from ezjobs.jobs where id=jid and status='open' and not is_illustrative) or exists(select 1 from ezjobs.role_preferences where user_id=u and job_id=jid) or exists(select 1 from ezjobs.applications where user_id=u and job_id=jid) then skipped:=skipped+1; continue; end if;
  perform ezjobs.set_saved(jid,pri,true,gen_random_uuid());
  if pri='top' and record is not null and record<>'null'::jsonb then
   perform ezjobs.update_application(jid,1,pg_catalog.jsonb_build_object('stage',coalesce(record->>'stage','Prioritised'),'notes',coalesce(record->>'notes',''),'next_step',coalesce(record->>'nextStep',''),'follow_up',coalesce(record->>'followUp','')),gen_random_uuid());
  end if;
  imported:=imported+1;
 end loop;
 result:=pg_catalog.jsonb_build_object('imported',imported,'skipped',skipped);
 insert into ezjobs.mutation_receipts(user_id,request_id,body,result) values(u,p_request_id,body,result);
 return result;
end $$;
revoke all on function ezjobs._job(text,boolean) from public,anon,authenticated;
revoke all on function public.ezjobs_geographies(), public.ezjobs_search(jsonb),public.ezjobs_job(text),public.ezjobs_set_saved(text,text,boolean,uuid),public.ezjobs_update_application(text,bigint,jsonb,uuid),public.ezjobs_workspace(text,integer),public.ezjobs_import_guest(jsonb,uuid) from public,anon,authenticated;
grant execute on function public.ezjobs_geographies(),public.ezjobs_search(jsonb),public.ezjobs_job(text) to anon,authenticated,service_role;
grant execute on function public.ezjobs_set_saved(text,text,boolean,uuid),public.ezjobs_update_application(text,bigint,jsonb,uuid),public.ezjobs_workspace(text,integer),public.ezjobs_import_guest(jsonb,uuid) to authenticated;
grant execute on all functions in schema ezjobs to service_role;
