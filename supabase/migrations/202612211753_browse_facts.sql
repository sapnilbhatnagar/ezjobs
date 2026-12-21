-- Exact, disposable read projection for plain lists, maps and pulses. No
-- advert text or user data. Both tables empty together on a crash,
-- at which point reads automatically use the live path until rewarmed.
set lock_timeout='2s';
create unlogged table ezjobs.browse_facts(
 id text primary key, company_id text not null, workplace text not null,
 published_at timestamptz, first_seen_at timestamptz, fetched_at timestamptz,
 posted_precision text, provider text, board text, detailed boolean, listing_country text, cities text[]
) with (fillfactor=85);
create unlogged table ezjobs.browse_progress (
 singleton boolean primary key default true check(singleton),
 through_id text not null default '', ready boolean not null default false
);
alter table ezjobs.browse_facts enable row level security;
alter table ezjobs.browse_progress enable row level security;
revoke all on ezjobs.browse_facts,ezjobs.browse_progress from public,anon,authenticated,service_role;

create function ezjobs.browse_cities(p_id text) returns text[]
language sql stable set search_path='' as $$
 select array_agg(distinct o.city_id) from ezjobs.job_offices jo
 join ezjobs.offices o on o.id=jo.office_id where jo.job_id=p_id
$$;

-- Only the cache changes here. The catalogue remains authoritative. Touches
-- of existing jobs can update in place without re-reading their offices.
create function ezjobs.maintain_browse_job() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' or (tg_op='UPDATE' and old.id<>new.id) then
   delete from ezjobs.browse_facts where id=old.id;
   if tg_op='DELETE' then return null; end if;
 end if;
 if new.status<>'open' or new.is_illustrative or not new.professional_role or new.repeated_listing
    or new.published_at<now()-interval '45 days' then
   if tg_op='UPDATE' then delete from ezjobs.browse_facts where id=new.id; end if;
   return null;
 end if;
 if tg_op='UPDATE' and old.id=new.id then
   update ezjobs.browse_facts set company_id=new.company_id,workplace=new.workplace,
     published_at=new.published_at,first_seen_at=new.first_seen_at,fetched_at=new.fetched_at,
     posted_precision=new.posted_precision,provider=new.source_provider,board=new.source_board,
     detailed=new.source_url like 'https://%' and octet_length(new.description)>=200,
     listing_country=new.listing_country
   where id=new.id;
   if found then return null; end if;
 end if;
 insert into ezjobs.browse_facts
 values (new.id,new.company_id,new.workplace,new.published_at,new.first_seen_at,new.fetched_at,
   new.posted_precision,new.source_provider,new.source_board,
   new.source_url like 'https://%' and octet_length(new.description)>=200,new.listing_country,ezjobs.browse_cities(new.id))
 on conflict(id) do update set company_id=excluded.company_id,workplace=excluded.workplace,
   published_at=excluded.published_at,first_seen_at=excluded.first_seen_at,fetched_at=excluded.fetched_at,
   posted_precision=excluded.posted_precision,provider=excluded.provider,board=excluded.board,
   detailed=excluded.detailed,listing_country=excluded.listing_country,cities=excluded.cities;
 return null;
end $$;
create trigger maintain_browse_job after insert or update of id,company_id,workplace,published_at,
 first_seen_at,fetched_at,posted_precision,source_provider,source_board,source_url,description,
 listing_country,status,is_illustrative,professional_role,repeated_listing,title or delete on ezjobs.jobs
 for each row execute function ezjobs.maintain_browse_job();

create function ezjobs.maintain_browse_links() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='offices' then
   update ezjobs.browse_facts f set cities=ezjobs.browse_cities(f.id)
   where f.id in (select jo.job_id from ezjobs.job_offices jo where jo.office_id=new.id);
 else
   if tg_op='DELETE' or (tg_op='UPDATE' and old.job_id<>new.job_id) then
     update ezjobs.browse_facts set cities=ezjobs.browse_cities(old.job_id) where id=old.job_id;
   end if;
   if tg_op<>'DELETE' then
     update ezjobs.browse_facts set cities=ezjobs.browse_cities(new.job_id) where id=new.job_id;
   end if;
 end if;
 return null;
end $$;
create trigger maintain_browse_links after insert or delete or update on ezjobs.job_offices
 for each row execute function ezjobs.maintain_browse_links();
create trigger maintain_browse_city after update of city_id on ezjobs.offices
 for each row when (old.city_id is distinct from new.city_id) execute function ezjobs.maintain_browse_links();
revoke all on function ezjobs.browse_cities(text),ezjobs.maintain_browse_job(),ezjobs.maintain_browse_links()
 from public,anon,authenticated,service_role;

-- One bounded page per call under the same lease as ingestion. Keyset
-- progress and the insert commit together. Only a completed cache is read.
create function public.ezjobs_warm_browse(p_owner uuid) returns jsonb
language plpgsql security definer set search_path='' set lock_timeout='150ms' as $$
declare cursor_id text; last_id text; n integer; bytes bigint;
begin
 if not exists(select from ezjobs.bulk_slot where owner=p_owner and expires>clock_timestamp()) then
   raise exception 'Bulk lease required';
 end if;
 bytes:=pg_database_size(current_database());
 if bytes>=435000000 then raise exception 'Browse reserve'; end if;
 insert into ezjobs.browse_progress default values on conflict do nothing;
 select through_id into cursor_id from ezjobs.browse_progress where not ready for update;
 if not found then return jsonb_build_object('ready',true,'bytes',bytes); end if;
 with page as materialized (
   select id,company_id,workplace,published_at,first_seen_at,fetched_at,posted_precision,
     source_provider,source_board,source_url like 'https://%' and octet_length(description)>=200 as detailed,
     listing_country,status='open' and not is_illustrative and professional_role and not repeated_listing
      and published_at>=now()-interval '45 days' as keep
   from ezjobs.jobs where id>cursor_id order by id limit 750 for share
 ), stored as (
   insert into ezjobs.browse_facts
   select id,company_id,workplace,published_at,first_seen_at,fetched_at,posted_precision,
     source_provider,source_board,detailed,listing_country,ezjobs.browse_cities(id)
   from page where keep on conflict(id) do nothing
 )
 select max(id),count(*) into last_id,n from page;
 update ezjobs.browse_progress set through_id=coalesce(last_id,cursor_id),ready=n<750 where singleton;
 return jsonb_build_object('ready',n<750,'bytes',bytes,'scanned',n);
end $$;
revoke all on function public.ezjobs_warm_browse(uuid) from public,anon,authenticated;
grant execute on function public.ezjobs_warm_browse(uuid) to service_role;

-- Match geography enablement, disabled sources and confirmation windows at
-- request time. Keep specialty filters on the existing full eligibility path.
do $$
declare body text:=pg_get_functiondef('ezjobs._matches(jsonb)'::regprocedure);
 anchor text:=' return query select j.id,';
begin
 if strpos(body,anchor)=0 or strpos(body,'browse_facts')>0 then raise exception 'Unknown matcher'; end if;
 execute replace(body,anchor,$fast$ if p_options-array['city','query','sort','facets','posted_days','limit','cursor']::text[]='{}'::jsonb
    and query='' and sort='recent' and exists(select from ezjobs.browse_progress where ready) then
   return query
   with scope as (
      select array_agg(c.id) cities from ezjobs.cities c join ezjobs.countries k on k.code=c.country_code
      where c.enabled and k.enabled and (city='world' or c.id=city or city='country:'||c.country_code)
   )
   select f.id,extract(epoch from f.published_at),f.company_id,f.workplace,f.published_at,
          f.posted_precision,f.first_seen_at
   from ezjobs.browse_facts f cross join scope s
   where f.fetched_at>=now()-interval '3 days' and f.published_at<=now()
     and (f.published_at>=now()-interval '21 days' or (
       posted_days>21 and f.published_at>=now()-interval '45 days'
       and f.posted_precision='exact' and f.fetched_at>=now()-interval '36 hours'
       and f.detailed and (f.provider,f.board) in (select * from ezjobs.confirmed_boards())))
     and (posted_days is null or posted_days=45 or ezjobs.posting_bucket(f.published_at,f.posted_precision)<=posted_days)
     and not exists(select from ezjobs.sources x where x.provider=f.provider and x.slug=f.board and not x.enabled)
     and ((f.listing_country is not null and (city='world' or city='country:'||f.listing_country)
       and f.listing_country in (select code from ezjobs.countries where enabled))
       or f.cities && s.cities);
   return;
 end if;
$fast$||anchor);
end $$;
