-- Fix for 041 (20 November 2026): ezjobs_reconcile_source and ezjobs_touch_source release the
-- board's lease when they finish, so a version tag written afterwards never matched the lease.
-- The fingerprint alone ties the tag to the snapshot the database holds; p_lease is kept in the
-- signature and ignored.
create or replace function public.ezjobs_set_source_etag(p_source_id text, p_lease uuid, p_feed_hash text, p_etag text)
returns void
language plpgsql
security definer
set search_path to ''
set statement_timeout to '5s'
as $function$
begin
 if p_etag is null or length(p_etag) > 512 or p_feed_hash is null then return; end if;
 update ezjobs.sources set feed_etag = p_etag
  where id = p_source_id and feed_hash = p_feed_hash and position(p_feed_hash in p_etag) > 0;
end $function$;
revoke all on function public.ezjobs_set_source_etag(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.ezjobs_set_source_etag(text, uuid, text, text) to service_role;
