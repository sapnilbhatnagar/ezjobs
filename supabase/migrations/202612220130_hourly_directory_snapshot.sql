-- The job index writes the Directory's pages and reads this snapshot every four hours. Rebuilding it every five
-- minutes took about 26 minutes of database time a day. Once an hour is enough, just before each index build.
-- The site's own Directory, which stands in when the index cannot answer, may show an hour-old copy.
create or replace function public.ezjobs_directory_snapshot(p_version timestamptz,p_part integer)
returns json language sql stable security definer set search_path='' set statement_timeout='2s' as $$
 select json_build_object('version',v.built,'parts',v.parts,'cities',case when p_part=0 then v.cities end,'rows',p.payload)
 from ezjobs.directory_version v join ezjobs.directory_parts p on p.part=p_part
 where v.built between now()-interval '75 minutes' and now()
 and p_part<v.parts and ((p_part=0 and p_version is null) or (p_part>0 and p_version=v.built))
$$;
select cron.alter_job(jobid,schedule:='7 * * * *') from cron.job where jobname='ezjobs-directory-snapshot';
