-- A closed or unknown job searched every open role for similar ones before
-- returning nothing. Look for similar roles only once the job itself is found.
set lock_timeout='2s';
do $$
declare
 body text:=pg_get_functiondef('public.ezjobs_job_page(text)'::regprocedure);
 before text:=$x$   (select f.* from fresh f join target t on t.team=f.team and t.company_id<>f.company_id
    order by f.published_at desc,f.id limit 24)$x$;
begin
 if strpos(body,before)=0 then raise exception 'Unexpected job page query'; end if;
 execute replace(body,before,$x$   select f.* from target t cross join lateral (
     select * from fresh where team=t.team and company_id<>t.company_id
     order by published_at desc,id limit 24) f$x$);
end $$;

-- Product directories and launch sites. Rows are private records, so they are
-- added by the operator and never seeded from this public repository.
create table ezjobs.launches (
  id text primary key check(id ~ '^[a-z0-9-]{2,60}$'),
  name text not null check(length(name) between 2 and 60),
  url text not null check(url ~ '^https://[^[:space:]]+$' and length(url)<=300),
  status text not null check(status in ('live','scheduled','review','founder','later','badge','skipped')),
  launch_on date,
  note text not null default '' check(length(note)<=300),
  revision int not null default 0,
  updated timestamptz not null default now()
);
alter table ezjobs.launches enable row level security;
revoke all on ezjobs.launches from public,anon,authenticated,service_role;

create function public.ezjobs_admin_launches() returns jsonb
language plpgsql stable security definer set search_path='' set statement_timeout='3s' as $$
begin
 if ezjobs.is_admin() is not true then raise insufficient_privilege; end if;
 return coalesce((select jsonb_agg(l order by l.launch_on nulls last,l.name)
   from (select * from ezjobs.launches order by name limit 200) l),'[]'::jsonb);
end $$;
create function public.ezjobs_admin_launch_save(p_id text,p_revision int,p_status text,p_launch_on date,p_note text)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='3s' as $$
declare item ezjobs.launches;
begin
 if ezjobs.is_admin() is not true then raise insufficient_privilege; end if;
 update ezjobs.launches set status=p_status,launch_on=p_launch_on,note=trim(p_note),revision=revision+1,updated=now()
 where id=p_id and revision=p_revision returning * into item;
 if not found then raise exception 'Refresh to see the latest status'; end if;
 return to_jsonb(item);
end $$;
revoke all on function public.ezjobs_admin_launches(),public.ezjobs_admin_launch_save(text,int,text,date,text) from public,anon,authenticated,service_role;
grant execute on function public.ezjobs_admin_launches(),public.ezjobs_admin_launch_save(text,int,text,date,text) to authenticated;
notify pgrst,'reload schema';
