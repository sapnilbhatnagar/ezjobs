-- Tracker removal and personal ordering (user request 19 October 2026).
-- Removing a role from the tracker deletes its application and history, and lowers a Top pick to
-- Interested so it is not recreated. The role stays saved. The tracker order is one bounded list
-- per person, written in a single request when a row is dragged.
create table ezjobs.tracker_order (
 user_id uuid primary key references auth.users on delete cascade,
 job_ids text[] not null default '{}' check(cardinality(job_ids)<=2000),
 updated_at timestamptz not null default now()
);
alter table ezjobs.tracker_order enable row level security;
create policy private_read on ezjobs.tracker_order for select to authenticated using (user_id=(select auth.uid()));

create function ezjobs.remove_application(p_job_id text,p_request_id uuid default gen_random_uuid()) returns jsonb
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
 update ezjobs.role_preferences set priority='interested',updated_at=now() where user_id=u and job_id=p_job_id and priority='top';
 update ezjobs.tracker_order set job_ids=pg_catalog.array_remove(job_ids,p_job_id),updated_at=now() where user_id=u;
 result:=pg_catalog.jsonb_build_object('job_id',p_job_id,'removed',removed);
 insert into ezjobs.mutation_receipts(user_id,request_id,body,result) values(u,p_request_id,body,result);
 return result;
end $$;

create function ezjobs.set_tracker_order(p_job_ids text[]) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null then raise exception using errcode='42501',message='Sign in to order your tracker'; end if;
 if p_job_ids is null or cardinality(p_job_ids)>2000 or pg_catalog.array_position(p_job_ids,null) is not null
  or exists(select 1 from pg_catalog.unnest(p_job_ids) id where length(id)>200)
  or (select count(distinct id) from pg_catalog.unnest(p_job_ids) id)<>cardinality(p_job_ids) then
  raise exception using errcode='22023',message='Invalid tracker order';
 end if;
 insert into ezjobs.tracker_order(user_id,job_ids) values(u,p_job_ids)
 on conflict(user_id) do update set job_ids=excluded.job_ids,updated_at=now();
 return pg_catalog.jsonb_build_object('count',cardinality(p_job_ids));
end $$;

create function ezjobs.get_tracker_order() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null then raise exception using errcode='42501',message='Sign in to open your workspace'; end if;
 return coalesce((select pg_catalog.to_jsonb(job_ids) from ezjobs.tracker_order where user_id=u),'[]'::jsonb);
end $$;

create function public.ezjobs_remove_application(p_job_id text,p_request_id uuid) returns jsonb
language sql security invoker set search_path='' as $$ select ezjobs.remove_application(p_job_id,p_request_id) $$;
create function public.ezjobs_set_tracker_order(p_job_ids text[]) returns jsonb
language sql security invoker set search_path='' as $$ select ezjobs.set_tracker_order(p_job_ids) $$;
create function public.ezjobs_tracker_order() returns jsonb
language sql stable security invoker set search_path='' as $$ select ezjobs.get_tracker_order() $$;

revoke all on function ezjobs.remove_application(text,uuid),ezjobs.set_tracker_order(text[]),ezjobs.get_tracker_order(),
 public.ezjobs_remove_application(text,uuid),public.ezjobs_set_tracker_order(text[]),public.ezjobs_tracker_order() from public,anon,authenticated;
grant execute on function ezjobs.remove_application(text,uuid),ezjobs.set_tracker_order(text[]),ezjobs.get_tracker_order(),
 public.ezjobs_remove_application(text,uuid),public.ezjobs_set_tracker_order(text[]),public.ezjobs_tracker_order() to authenticated;
grant execute on function ezjobs.remove_application(text,uuid),ezjobs.set_tracker_order(text[]),ezjobs.get_tracker_order() to service_role;
