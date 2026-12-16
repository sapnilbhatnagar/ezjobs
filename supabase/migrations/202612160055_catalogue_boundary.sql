-- Apply after deploying the server catalogue proxy and the matching Vite middleware.
-- These functions return full role content to the proxy, which verifies access.
revoke execute on function public.ezjobs_job(text),public.ezjobs_roles(text[]),
 public.ezjobs_search(jsonb),public.ezjobs_map(jsonb) from public,anon,authenticated;
grant execute on function public.ezjobs_job(text),public.ezjobs_roles(text[]),
 public.ezjobs_search(jsonb),public.ezjobs_map(jsonb) to service_role;
