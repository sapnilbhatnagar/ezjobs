-- Local test database only. Production migrations use Supabase's actual auth.
do $$ begin
 if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin;end if;
 if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin;end if;
 if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls;end if;
end $$;
create schema auth;
create table auth.users(id uuid primary key,email text,created_at timestamptz not null default now(),last_sign_in_at timestamptz,email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to anon,authenticated,service_role;
grant execute on function auth.uid() to anon,authenticated,service_role;
create function public.test_assert(condition boolean,message text) returns void language plpgsql as $$ begin if condition is distinct from true then raise exception 'Assertion failed: %',message;end if;end $$;

-- Migration 041 reschedules existing hosted jobs. No scheduler runs locally.
create schema cron;
create table cron.job(jobid bigint primary key, jobname text, schedule text);
insert into cron.job values (1,'ezjobs-sources',null),(2,'ezjobs-board-finder',null);
create function cron.alter_job(bigint, schedule text) returns void language sql as $$
 update cron.job set schedule = $2 where jobid = $1
$$;
