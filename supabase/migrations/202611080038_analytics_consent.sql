-- Consent for account billing analytics. No anonymous visitor data is stored here.
create table ezjobs.analytics_consent (
 user_id uuid primary key references auth.users on delete cascade,
 accepted boolean not null,
 version integer not null check (version > 0),
 updated_at timestamptz not null default now()
);
alter table ezjobs.analytics_consent enable row level security;
grant all on ezjobs.analytics_consent to service_role;

create function public.ezjobs_set_analytics_consent(p_accepted boolean, p_version integer default 1) returns void
language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid();
begin
 if u is null then raise exception using errcode='42501', message='Sign in to save consent'; end if;
 if p_accepted is null or p_version <> 1 then raise exception 'Invalid consent'; end if;
 insert into ezjobs.analytics_consent(user_id, accepted, version) values(u, p_accepted, p_version)
 on conflict(user_id) do update set accepted=excluded.accepted, version=excluded.version, updated_at=now();
end $$;
revoke all on function public.ezjobs_set_analytics_consent(boolean,integer) from public, anon;
grant execute on function public.ezjobs_set_analytics_consent(boolean,integer) to authenticated;

create function public.ezjobs_my_analytics_consent() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception using errcode='42501', message='Sign in to read consent'; end if;
 return (select pg_catalog.to_jsonb(c)-'user_id' from ezjobs.analytics_consent c where user_id=auth.uid());
end $$;
revoke all on function public.ezjobs_my_analytics_consent() from public, anon;
grant execute on function public.ezjobs_my_analytics_consent() to authenticated;

-- Only the verified Stripe webhook may read consent for another user.
create function public.ezjobs_analytics_consent(p_user uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select accepted and version=1 from ezjobs.analytics_consent where user_id=p_user),false)
$$;
revoke all on function public.ezjobs_analytics_consent(uuid) from public, anon, authenticated;
grant execute on function public.ezjobs_analytics_consent(uuid) to service_role;
