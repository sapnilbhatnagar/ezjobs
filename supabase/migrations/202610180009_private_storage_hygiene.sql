-- Retry receipts store a fingerprint, never repeated copies of private notes.
create function ezjobs._fingerprint(p_body jsonb) returns jsonb
language sql immutable set search_path='' as $$select pg_catalog.jsonb_build_object('sha256',pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_body::text,'UTF8')),'hex'))$$;
update ezjobs.mutation_receipts set body=ezjobs._fingerprint(body);
create function ezjobs._receipt_body() returns trigger language plpgsql set search_path='' as $$begin new.body:=ezjobs._fingerprint(new.body);return new;end $$;
create trigger receipt_fingerprint before insert on ezjobs.mutation_receipts for each row execute function ezjobs._receipt_body();
create or replace function ezjobs._receipt(p_user uuid,p_request uuid,p_body jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r ezjobs.mutation_receipts; begin
 if p_request is null then raise exception using errcode='22023',message='A request ID is required'; end if;
 select * into r from ezjobs.mutation_receipts where user_id=p_user and request_id=p_request;
 if found then
  if r.body<>ezjobs._fingerprint(p_body) then raise exception using errcode='22023',message='A request ID cannot be reused for a different change';end if;
  return r.result;
 end if;return null;
end $$;
-- Plan history is coalesced; explicit stage changes always retain their event.
do $$declare definition text; begin
 select pg_catalog.pg_get_functiondef('ezjobs.update_application(text,bigint,jsonb,uuid)'::regprocedure) into definition;
 definition:=replace(definition,'errcode=''P0002''','errcode=''PT404''');
 definition:=replace(definition,'  insert into ezjobs.application_events(user_id,job_id,kind,description,request_id)', '  if a.stage<>next_stage or not exists(select 1 from ezjobs.application_events where user_id=u and job_id=p_job_id and kind=''plan'' and at>now()-interval ''5 minutes'') then insert into ezjobs.application_events(user_id,job_id,kind,description,request_id)');
 definition:=replace(definition,'''Updated application plan'' end,p_request_id);','''Updated application plan'' end,p_request_id); end if;');
 execute definition;
end $$;
create function public.ezjobs_maintain(p_limit integer default 500) returns jsonb
language plpgsql security definer set search_path='' as $$
declare receipts integer; roles integer; begin
 if p_limit<1 or p_limit>2000 then raise exception 'Invalid maintenance batch';end if;
 with target as (select user_id,request_id from ezjobs.mutation_receipts where created_at<now()-interval '7 days' order by created_at limit p_limit for update skip locked)
 delete from ezjobs.mutation_receipts r using target t where r.user_id=t.user_id and r.request_id=t.request_id;get diagnostics receipts=row_count;
 with target as (select j.id from ezjobs.jobs j where j.status='closed' and j.updated_at<now()-interval '30 days' and not exists(select 1 from ezjobs.applications a where a.job_id=j.id) and not exists(select 1 from ezjobs.role_preferences p where p.job_id=j.id) order by j.updated_at limit p_limit for update skip locked)
 delete from ezjobs.jobs j using target t where j.id=t.id;get diagnostics roles=row_count;
 return pg_catalog.jsonb_build_object('receipts',receipts,'unreferenced_closed_roles',roles);
end $$;
create index applications_by_job on ezjobs.applications(job_id);
create index preferences_by_job on ezjobs.role_preferences(job_id);
create index jobs_closed_cleanup on ezjobs.jobs(updated_at,id) where status='closed';
create function public.ezjobs_release_claim(p_lease uuid) returns void language sql security definer set search_path='' as $$update ezjobs.sources set lease_token=null,lease_expires_at=null where lease_token=p_lease$$;
revoke all on function ezjobs._fingerprint(jsonb),ezjobs._receipt_body() from public,anon,authenticated;
revoke all on function public.ezjobs_maintain(integer),public.ezjobs_release_claim(uuid) from public,anon,authenticated;
grant execute on function public.ezjobs_maintain(integer),public.ezjobs_release_claim(uuid) to service_role;
