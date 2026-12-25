-- Confirmed removal keeps the role saved, including after an earlier unsave.
create or replace function ezjobs.remove_application(p_job_id text,p_request_id uuid default gen_random_uuid()) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); body jsonb; cached jsonb; result jsonb; removed boolean;
begin
 if u is null then raise exception using errcode='42501',message='Sign in to update applications'; end if;
 if p_job_id is null or length(p_job_id)>200 then raise exception using errcode='22023',message='Choose a valid role'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text,48217));
 body:=pg_catalog.jsonb_build_object('operation','remove_application','job',p_job_id);
 cached:=ezjobs._receipt(u,p_request_id,body); if cached is not null then return cached; end if;
 delete from ezjobs.applications where user_id=u and job_id=p_job_id;
 removed:=found;
 if removed then
  insert into ezjobs.role_preferences(user_id,job_id,priority,saved) values (u,p_job_id,'interested',true)
  on conflict(user_id,job_id) do update set priority='interested',saved=true,updated_at=now();
  update ezjobs.tracker_order set job_ids=pg_catalog.array_remove(job_ids,p_job_id),updated_at=now() where user_id=u;
 end if;
 result:=pg_catalog.jsonb_build_object('job_id',p_job_id,'removed',removed);
 insert into ezjobs.mutation_receipts(user_id,request_id,body,result) values(u,p_request_id,body,result);
 return result;
end $$;
