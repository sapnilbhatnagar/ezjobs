-- Rebuildable, service-only cache of the same public tuples. No application
-- links, descriptions, member IDs or billing data. A crash discards the cache.
create unlogged table ezjobs.directory_parts (
 part integer primary key check(part between 0 and 4),
 payload json not null,
 checksum text not null
) with (toast.autovacuum_vacuum_scale_factor=0.05);
create unlogged table ezjobs.directory_version (
 singleton boolean primary key default true check(singleton),
 built timestamptz not null,
 parts integer not null check(parts between 1 and 5),
 cities json not null
);
alter table ezjobs.directory_parts enable row level security;
alter table ezjobs.directory_version enable row level security;
revoke all on ezjobs.directory_parts,ezjobs.directory_version from public,anon,authenticated,service_role;

create function ezjobs.refresh_directory() returns integer
language plpgsql set search_path='' as $$
declare
 stamp timestamptz:=now(); batch json; cities json; last_row json;
 boundary timestamptz; after_id text; n integer; total integer:=0; i integer:=0;
begin
 if not pg_try_advisory_xact_lock(hashtext('ezjobs.refresh_directory')) then return null; end if;
 select public.ezjobs_directory_cities() into cities;
 if coalesce(json_array_length(cities),0)=0 then raise exception 'No directory markets'; end if;
 loop
   batch:=public.ezjobs_directory_rows(stamp,boundary,after_id);
   n:=json_array_length(batch);
   exit when n=0;
   total:=total+n;
   if total>60000 or n is null or n>12000 then raise exception 'Invalid directory size'; end if;
   last_row:=batch->(n-1);
   if after_id is not distinct from last_row->>0 or last_row->>6 is null then
     raise exception 'Invalid directory cursor';
   end if;
   after_id:=last_row->>0;
   boundary:=(last_row->>6)::timestamptz;
   insert into ezjobs.directory_parts as p(part,payload,checksum) values(i,batch,md5(batch::text))
   on conflict(part) do update set payload=excluded.payload,checksum=excluded.checksum
     where p.checksum<>excluded.checksum;
   i:=i+1;
   exit when n<12000;
 end loop;
 if total=0 then raise exception 'Empty directory'; end if;
 delete from ezjobs.directory_parts where part>=i;
 -- A single transaction publishes all parts together. Readers pin this
 -- timestamp on subsequent requests and fall back if the version changed.
 insert into ezjobs.directory_version(built,parts,cities) values(stamp,i,cities)
 on conflict(singleton) do update set built=excluded.built,parts=excluded.parts,cities=excluded.cities;
 return total;
end $$;
revoke all on function ezjobs.refresh_directory() from public,anon,authenticated,service_role;

create function public.ezjobs_directory_snapshot(p_version timestamptz,p_part integer)
returns json language sql stable security definer set search_path='' set statement_timeout='2s' as $$
 select json_build_object('version',v.built,'parts',v.parts,'cities',case when p_part=0 then v.cities end,'rows',p.payload)
 from ezjobs.directory_version v join ezjobs.directory_parts p on p.part=p_part
 where v.built between now()-interval '6 minutes' and now()
 and p_part<v.parts and ((p_part=0 and p_version is null) or (p_part>0 and p_version=v.built))
$$;
revoke all on function public.ezjobs_directory_snapshot(timestamptz,integer) from public,anon,authenticated;
grant execute on function public.ezjobs_directory_snapshot(timestamptz,integer) to service_role;
-- Operator runs a measured canary before enabling the offset cron job.
