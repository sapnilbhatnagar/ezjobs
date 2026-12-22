-- Only the reporting service needs the opaque IDs already used by PostHog.
create function public.ezjobs_analytics_staff() returns uuid[]
language sql stable security definer set search_path='' set statement_timeout='3s' as $$
  select coalesce(array_agg(u.id), '{}'::uuid[])
  from auth.users u join ezjobs.admins a on a.email = lower(u.email)
  where u.email_confirmed_at is not null
$$;
revoke all on function public.ezjobs_analytics_staff() from public, anon, authenticated;
grant execute on function public.ezjobs_analytics_staff() to service_role;
