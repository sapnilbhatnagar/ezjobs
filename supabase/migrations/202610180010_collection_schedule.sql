-- Free-plan compatible bounded collection. Credentials are read from Vault at run time.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
create function public.ezjobs_schedule_collection(p_url text,p_token text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare secret_id uuid; job bigint; begin
 if p_url<>'https://ezjobs-woad.vercel.app/api/ingest' or p_token!~'^[a-f0-9]{64}$' then raise exception 'Invalid collection destination'; end if;
 select id into secret_id from vault.secrets where name='ezjobs_collection_token';
 if secret_id is null then perform vault.create_secret(p_token,'ezjobs_collection_token','EzJobs scheduled collector');else perform vault.update_secret(secret_id,p_token,'ezjobs_collection_token','EzJobs scheduled collector');end if;
 select cron.schedule('ezjobs-sources','*/15 * * * *',$cron$select net.http_get(url:='https://ezjobs-woad.vercel.app/api/ingest',headers:=jsonb_build_object('Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='ezjobs_collection_token')),timeout_milliseconds:=55000)$cron$) into job;
 perform cron.schedule('ezjobs-private-maintenance','20 3 * * *','select public.ezjobs_maintain(500)');
 return pg_catalog.jsonb_build_object('job',job,'cadence','15 minutes');
end $$;
revoke all on function public.ezjobs_schedule_collection(text,text) from public,anon,authenticated;
grant execute on function public.ezjobs_schedule_collection(text,text) to service_role;
