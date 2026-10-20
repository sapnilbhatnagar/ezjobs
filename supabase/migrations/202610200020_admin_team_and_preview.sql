-- Administrator team and plan preview (user request 20 October 2026).
-- Administrators never pay and always keep the admin portal. For testing they can preview the
-- product as a Free member: preview_free makes their entitlement inactive without touching billing.
insert into ezjobs.admins (email) values ('sapnilbhatnagar07@gmail.com'), ('ankita.awasthi11@gmail.com')
on conflict do nothing;
alter table ezjobs.admins add column preview_free boolean not null default false;

create or replace function public.ezjobs_entitlement() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid := auth.uid(); s ezjobs.subscriptions; admin boolean; preview boolean;
begin
 if u is null then raise exception using errcode='42501', message='Sign in to check your plan'; end if;
 admin := ezjobs.is_admin();
 select a.preview_free into preview from auth.users x join ezjobs.admins a on a.email = lower(x.email) where x.id = u;
 select * into s from ezjobs.subscriptions where user_id = u
  order by (status in ('active','trialing')) desc, current_period_end desc nulls last limit 1;
 return pg_catalog.jsonb_build_object(
  'admin', admin,
  'preview_free', admin and coalesce(preview, false),
  'active', (admin and not coalesce(preview, false))
   or coalesce(s.status in ('active','trialing') and s.current_period_end > now(), false) and not (admin and coalesce(preview, false)),
  'plan', s.plan, 'status', s.status, 'current_period_end', s.current_period_end,
  'cancel_at_period_end', coalesce(s.cancel_at_period_end, false),
  'amount', s.amount, 'currency', s.currency);
end $$;

create function public.ezjobs_admin_set_preview(p_free boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if not ezjobs.is_admin() then raise exception using errcode='42501', message='Administrator access only'; end if;
 update ezjobs.admins a set preview_free = coalesce(p_free, false)
  from auth.users x where x.id = auth.uid() and a.email = lower(x.email);
 return pg_catalog.jsonb_build_object('preview_free', coalesce(p_free, false));
end $$;
revoke all on function public.ezjobs_admin_set_preview(boolean) from public, anon, authenticated;
grant execute on function public.ezjobs_admin_set_preview(boolean) to authenticated;
