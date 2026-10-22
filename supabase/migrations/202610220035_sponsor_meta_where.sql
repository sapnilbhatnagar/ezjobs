-- PostgREST refuses UPDATE without WHERE (safeupdate). The register settings are one row; name it.
create or replace function public.ezjobs_sponsor_begin() returns integer
language plpgsql security definer set search_path='' as $$
declare g integer; begin
 update ezjobs.sponsor_register_meta set next_generation=greatest(generation,next_generation)+1 where only_row returning next_generation into g;
 delete from ezjobs.sponsor_register where generation=g;
 return g;
end $$;

create or replace function public.ezjobs_sponsor_finish(p_generation integer,p_meta jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare n integer; begin
 if p_generation<>(select next_generation from ezjobs.sponsor_register_meta) then raise exception using errcode='22023',message='Not the generation being loaded'; end if;
 select count(*) into n from ezjobs.sponsor_register where generation=p_generation;
 if n<1000 then raise exception using errcode='22023',message='Register load looks incomplete'; end if;
 update ezjobs.sponsor_register_meta set generation=p_generation,source_url=left(p_meta->>'source_url',500),published_at=(p_meta->>'published_at')::timestamptz,
  organisations=(p_meta->>'organisations')::integer,row_count=n,loaded_at=now() where only_row;
 delete from ezjobs.sponsor_register where generation<>p_generation;
 return pg_catalog.jsonb_build_object('generation',p_generation,'rows',n);
end $$;

create or replace function public.ezjobs_admin_set_probing(p_enabled boolean) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 update ezjobs.sponsor_register_meta set probe_enabled=p_enabled where only_row;
 return p_enabled;
end $$;
