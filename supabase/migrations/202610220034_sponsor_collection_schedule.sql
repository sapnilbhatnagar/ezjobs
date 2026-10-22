-- Weekly sponsor register load and the background search for employers' job boards
-- (22 October 2026). Uses the collector's Vault credential; skipped where that schedule is absent.
do $$begin
 if exists(select 1 from cron.job where jobname='ezjobs-sources') then
  perform cron.schedule('ezjobs-sponsor-register','30 5 * * 1',$cron$select net.http_get(url:='https://www.ezjobs.company/api/ingest?task=sponsors',headers:=jsonb_build_object('Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='ezjobs_collection_token')),timeout_milliseconds:=58000)$cron$);
  perform cron.schedule('ezjobs-board-finder','2-59/10 * * * *',$cron$select net.http_get(url:='https://www.ezjobs.company/api/ingest?task=probe',headers:=jsonb_build_object('Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='ezjobs_collection_token')),timeout_milliseconds:=55000)$cron$);
 end if;
end $$;
