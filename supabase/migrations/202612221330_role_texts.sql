-- The job index writes role pages on Cloudflare. It asks for each role's text once, in small batches by
-- id, so a crawler that reads thousands of role pages no longer reaches this database.
set lock_timeout='2s';
create function public.ezjobs_role_texts(p_ids text[]) returns jsonb
language sql stable security definer set search_path='' set statement_timeout='4s' as $$
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_array(
   j.id,j.source_url,j.source_job_id,j.location_label,c.website,pg_catalog.left(j.description,30000))),'[]'::jsonb)
 from pg_catalog.unnest(p_ids[1:200]) w(id) join ezjobs.jobs j on j.id=w.id join ezjobs.companies c on c.id=j.company_id
 where j.status='open' and not j.is_illustrative and j.professional_role and j.source_url like 'https://%'
$$;
revoke all on function public.ezjobs_role_texts(text[]) from public,anon,authenticated;
grant execute on function public.ezjobs_role_texts(text[]) to service_role;
