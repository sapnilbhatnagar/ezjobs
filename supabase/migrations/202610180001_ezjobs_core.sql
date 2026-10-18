-- EzJobs owns its namespace. No NextMove tables or auth configuration are changed.
create schema if not exists ezjobs;
revoke all on schema ezjobs from public;
grant usage on schema ezjobs to anon, authenticated, service_role;
alter default privileges in schema ezjobs revoke execute on functions from public;

create table ezjobs.countries (
 code text primary key check(code ~ '^[A-Z]{2}$'), name text not null,
 enabled boolean not null default false
);
create table ezjobs.cities (
 id text primary key check(id ~ '^[a-z0-9-]{1,80}$'), country_code text not null references ezjobs.countries,
 name text not null, timezone text not null, currency text not null check(currency ~ '^[A-Z]{3}$'),
 lat double precision not null check(lat between -85 and 85), lng double precision not null check(lng between -180 and 180),
 zoom double precision not null default 13 check(zoom between 3 and 19), enabled boolean not null default false
);
create table ezjobs.companies (
 id text primary key check(id ~ '^[a-z0-9-]{1,100}$'), name text not null check(length(name) between 1 and 180),
 website text not null check(website ~ '^https://'), industry text not null default '', stage text not null default '',
 size text not null default '', description text not null default '' check(length(description)<=5000),
 brand_color text not null default '#f0f0ed' check(brand_color ~ '^#[0-9a-fA-F]{6}$'),
 brand_ink text not null default '#303634' check(brand_ink ~ '^#[0-9a-fA-F]{6}$'), mark text not null default '',
 updated_at timestamptz not null default now()
);
create table ezjobs.offices (
 id text primary key, company_id text not null references ezjobs.companies, city_id text not null references ezjobs.cities,
 area text not null default '', address text, lat double precision not null check(lat between -85 and 85),
 lng double precision not null check(lng between -180 and 180),
 location_precision text not null default 'approximate' check(location_precision in ('city','approximate','verified')),
 coordinates point generated always as (point(lng,lat)) stored,
 unique(company_id,city_id,id)
);
create index offices_city_company on ezjobs.offices(city_id,company_id);
-- PostgreSQL's native point GiST index supports exact viewport boxes without
-- requiring an extension on the development database. Distances are not inferred.
create index offices_viewport on ezjobs.offices using gist(coordinates);

create table ezjobs.jobs (
 id text primary key check(length(id) between 1 and 180), company_id text not null references ezjobs.companies,
 title text not null check(length(title) between 1 and 240), team text not null default 'Operations', department text not null default '',
 workplace text not null check(workplace in ('Remote','Hybrid','On-site')), seniority text not null default '',
 salary_min integer check(salary_min>=0), salary_max integer check(salary_max>=salary_min), currency text check(currency ~ '^[A-Z]{3}$'),
 location_label text not null default '', description text not null check(length(description)<=60000),
 search_text text not null default '', search_document tsvector generated always as(to_tsvector('english'::regconfig,search_text)) stored,
 source_provider text not null check(source_provider in ('greenhouse','lever','ashby')), source_board text not null,
 source_job_id text not null, source_url text not null check(source_url ~ '^https://'),
 published_at timestamptz not null default now(), fetched_at timestamptz not null default now(),
 updated_at timestamptz not null default now(), status text not null default 'open' check(status in ('open','closed')),
 is_illustrative boolean not null default false,
 unique(source_provider,source_board,source_job_id)
);
create index jobs_company_open on ezjobs.jobs(company_id,published_at desc,id) where status='open' and not is_illustrative;
create index jobs_search on ezjobs.jobs using gin(search_document);
create index jobs_recent on ezjobs.jobs(published_at desc,id) where status='open' and not is_illustrative;
create index jobs_salary on ezjobs.jobs(salary_min desc,id) where status='open' and not is_illustrative;
create table ezjobs.job_offices (
 job_id text not null references ezjobs.jobs on delete cascade,
 office_id text not null references ezjobs.offices, primary key(job_id,office_id)
);
create index job_offices_reverse on ezjobs.job_offices(office_id,job_id);

create table ezjobs.role_preferences (
 user_id uuid not null references auth.users on delete cascade, job_id text not null references ezjobs.jobs,
 saved boolean not null default true, priority text not null default 'interested' check(priority in ('top','interested','later')),
 updated_at timestamptz not null default now(), primary key(user_id,job_id)
);
create index saved_by_user on ezjobs.role_preferences(user_id,updated_at desc,job_id) where saved;
create table ezjobs.applications (
 user_id uuid not null references auth.users on delete cascade, job_id text not null references ezjobs.jobs,
 stage text not null default 'Prioritised' check(stage in ('Prioritised','Preparing','Referral','Applied','Interview','Offer','Closed')),
 next_step text not null default '' check(length(next_step)<=240), notes text not null default '' check(length(notes)<=5000),
 follow_up date, applied_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 version bigint not null default 1 check(version>0), primary key(user_id,job_id)
);
create index applications_by_user on ezjobs.applications(user_id,updated_at desc,job_id);
create index applications_by_stage on ezjobs.applications(user_id,stage,updated_at desc,job_id);
create index applications_follow_up on ezjobs.applications(user_id,follow_up,job_id) where follow_up is not null and stage not in ('Closed','Offer');
create table ezjobs.application_events (
 id bigint generated always as identity primary key, user_id uuid not null, job_id text not null,
 kind text not null check(kind in ('prioritised','priority','stage','plan','saved')), description text not null,
 at timestamptz not null default now(), request_id uuid not null,
 foreign key(user_id,job_id) references ezjobs.applications on delete cascade,
 unique(user_id,request_id)
);
create index events_by_application on ezjobs.application_events(user_id,job_id,at desc,id desc);
create table ezjobs.mutation_receipts (
 user_id uuid not null references auth.users on delete cascade, request_id uuid not null,
 body jsonb not null, result jsonb not null, created_at timestamptz not null default now(),
 primary key(user_id,request_id)
);
create index receipts_expiry on ezjobs.mutation_receipts(created_at);
create table ezjobs.ingestion_runs (
 id uuid primary key default gen_random_uuid(), provider text not null, board text not null,
 started_at timestamptz not null default now(), finished_at timestamptz, status text not null default 'running' check(status in ('running','success','failed')),
 fetched_count integer not null default 0, accepted_count integer not null default 0, error_code text
);
create index ingestion_latest on ezjobs.ingestion_runs(provider,board,started_at desc);

revoke all on all tables in schema ezjobs from public,anon,authenticated;
revoke all on all sequences in schema ezjobs from public,anon,authenticated;
alter default privileges in schema ezjobs revoke all on tables from public,anon,authenticated;

-- Deliberate read-only public catalogue grants. No ingestion/operational metadata
-- or private tables are granted to anonymous visitors.
do $$ declare t text; begin
 foreach t in array array['countries','cities','companies','offices','jobs','job_offices'] loop
  execute format('alter table ezjobs.%I enable row level security',t);
  execute format('create policy catalogue_read on ezjobs.%I for select to anon,authenticated using (true)',t);
  -- Public reads use bounded RPCs; raw catalogue tables are not exposed.
 end loop;
 foreach t in array array['role_preferences','applications','application_events'] loop
  execute format('alter table ezjobs.%I enable row level security',t);
  execute format('create policy private_read on ezjobs.%I for select to authenticated using (user_id=(select auth.uid()))',t);
  execute format('grant select on ezjobs.%I to authenticated',t);
 end loop;
end $$;
alter table ezjobs.mutation_receipts enable row level security;
alter table ezjobs.ingestion_runs enable row level security;
-- Private writes are available only through checked, transactional functions.
grant all on all tables in schema ezjobs to service_role;
grant usage,select on all sequences in schema ezjobs to service_role;

create function ezjobs._receipt(p_user uuid,p_request uuid,p_body jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r ezjobs.mutation_receipts; begin
 if p_request is null then raise exception using errcode='22023',message='A request ID is required'; end if;
 select * into r from ezjobs.mutation_receipts where user_id=p_user and request_id=p_request;
 if found then
  if r.body<>p_body then raise exception using errcode='22023',message='A request ID cannot be reused for a different change'; end if;
  return r.result;
 end if;
 return null;
end $$;
create function ezjobs.set_saved(p_job_id text,p_priority text default 'interested',p_saved boolean default true,p_request_id uuid default gen_random_uuid()) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); body jsonb; cached jsonb; result jsonb; a ezjobs.applications; prior ezjobs.role_preferences; added boolean:=false;
begin
 if u is null then raise exception using errcode='42501',message='Sign in to save roles'; end if;
 if p_priority is null or p_priority not in ('top','interested','later') or p_saved is null then raise exception using errcode='22023',message='Choose a valid priority'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text,48217));
 body:=pg_catalog.jsonb_build_object('operation','save','job',p_job_id,'priority',p_priority,'saved',p_saved);
 cached:=ezjobs._receipt(u,p_request_id,body); if cached is not null then return cached; end if;
 if not exists(select 1 from ezjobs.jobs where id=p_job_id and not is_illustrative and (not p_saved or status='open')) then
  raise exception using errcode='P0002',message='This role is no longer available to save';
 end if;
 select * into prior from ezjobs.role_preferences where user_id=u and job_id=p_job_id;
 insert into ezjobs.role_preferences(user_id,job_id,priority,saved) values(u,p_job_id,p_priority,p_saved)
 on conflict(user_id,job_id) do update set saved=excluded.saved,priority=case when excluded.saved then excluded.priority else ezjobs.role_preferences.priority end,updated_at=now();
 if p_saved and p_priority='top' then
  insert into ezjobs.applications(user_id,job_id) values(u,p_job_id) on conflict do nothing;
  added:=found;
 end if;
 select * into a from ezjobs.applications where user_id=u and job_id=p_job_id;
 if a.job_id is not null and (added or prior.saved is distinct from p_saved or (p_saved and prior.priority is distinct from p_priority)) then
  insert into ezjobs.application_events(user_id,job_id,kind,description,request_id) values(u,p_job_id,
   case when added then 'prioritised' when not p_saved then 'saved' else 'priority' end,
   case when added then 'Prioritised for application' when not p_saved then 'Removed from shortlist' else 'Updated role priority' end,p_request_id);
 end if;
 result:=pg_catalog.jsonb_build_object('job_id',p_job_id,'saved',p_saved,'version',a.version,'stage',a.stage);
 insert into ezjobs.mutation_receipts(user_id,request_id,body,result) values(u,p_request_id,body,result);
 return result;
end $$;

create function ezjobs.update_application(p_job_id text,p_expected_version bigint,p_patch jsonb,p_request_id uuid default gen_random_uuid()) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); body jsonb; cached jsonb; result jsonb; a ezjobs.applications; next_stage text; next_notes text; v_next_step text; next_date date;
begin
 if u is null then raise exception using errcode='42501',message='Sign in to update applications'; end if;
 if p_patch is null or pg_catalog.jsonb_typeof(p_patch)<>'object' or exists(select 1 from pg_catalog.jsonb_object_keys(p_patch) k where k not in ('stage','next_step','notes','follow_up')) then
  raise exception using errcode='22023',message='Unsupported application change';
 end if;
 if (p_patch?'notes' and pg_catalog.jsonb_typeof(p_patch->'notes')<>'string') or (p_patch?'next_step' and pg_catalog.jsonb_typeof(p_patch->'next_step')<>'string') or (p_patch?'stage' and pg_catalog.jsonb_typeof(p_patch->'stage')<>'string') then
  raise exception using errcode='22023',message='Application text must be a string';
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text,48217));
 body:=pg_catalog.jsonb_build_object('operation','application','job',p_job_id,'version',p_expected_version,'patch',p_patch);
 cached:=ezjobs._receipt(u,p_request_id,body); if cached is not null then return cached; end if;
 select * into a from ezjobs.applications where user_id=u and job_id=p_job_id for update;
 if not found then raise exception using errcode='P0002',message='Application not found'; end if;
 if p_expected_version is null or a.version<>p_expected_version then raise exception using errcode='40001',message='This application changed on another device. Reload before saving'; end if;
 next_stage:=coalesce(p_patch->>'stage',a.stage);next_notes:=coalesce(p_patch->>'notes',a.notes);v_next_step:=coalesce(p_patch->>'next_step',a.next_step);
 next_date:=case when p_patch?'follow_up' then nullif(p_patch->>'follow_up','')::date else a.follow_up end;
 if next_stage not in ('Prioritised','Preparing','Referral','Applied','Interview','Offer','Closed') or length(next_notes)>5000 or length(v_next_step)>240 then
  raise exception using errcode='22023',message='Check the application stage and text length';
 end if;
 if (next_stage,next_notes,v_next_step,next_date) is distinct from (a.stage,a.notes,a.next_step,a.follow_up) then
  update ezjobs.applications set stage=next_stage,notes=next_notes,next_step=v_next_step,follow_up=next_date,
   applied_at=case when next_stage='Applied' then coalesce(applied_at,now()) when next_stage in ('Prioritised','Preparing','Referral') then null else applied_at end,
   updated_at=now(),version=version+1 where user_id=u and job_id=p_job_id;
  insert into ezjobs.application_events(user_id,job_id,kind,description,request_id)
   values(u,p_job_id,case when a.stage<>next_stage then 'stage' else 'plan' end,case when a.stage<>next_stage then 'Moved to '||next_stage else 'Updated application plan' end,p_request_id);
 end if;
 select pg_catalog.jsonb_build_object('job_id',job_id,'version',version,'stage',stage,'updated_at',updated_at,'applied_at',applied_at) into result from ezjobs.applications where user_id=u and job_id=p_job_id;
 insert into ezjobs.mutation_receipts(user_id,request_id,body,result) values(u,p_request_id,body,result);
 return result;
end $$;

create function ezjobs.search_jobs(p_city text default 'london',p_query text default '',p_team text default null,p_workplace text default null,p_min_salary integer default null,p_sort text default 'recent',p_limit integer default 30,p_before_score numeric default null,p_after_id text default '',p_west double precision default null,p_south double precision default null,p_east double precision default null,p_north double precision default null,p_company text default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb; begin
 if p_limit is null or p_limit<1 or p_limit>100 or length(p_query)>160 or p_sort not in ('recent','salary') or length(p_after_id)>180 then raise exception using errcode='22023',message='Invalid search options'; end if;
 if num_nonnulls(p_west,p_south,p_east,p_north) not in (0,4) or (p_west is not null and (p_west not between -180 and 180 or p_east not between -180 and 180 or p_south not between -85 and 85 or p_north not between -85 and 85 or p_south>p_north)) then raise exception using errcode='22023',message='Invalid map bounds'; end if;
 with eligible as (
  select j.*,case when p_sort='salary' then coalesce(j.salary_min,-1)::numeric else extract(epoch from j.published_at) end as score
  from ezjobs.jobs j where j.status='open' and not j.is_illustrative
   and (p_company is null or j.company_id=p_company)
   and (p_query='' or j.search_document @@ pg_catalog.websearch_to_tsquery('english'::regconfig,p_query))
   and (p_team is null or j.team=p_team) and (p_workplace is null or j.workplace=p_workplace)
   and (p_min_salary is null or j.salary_min>=p_min_salary)
   and exists(select 1 from ezjobs.job_offices jo join ezjobs.offices o on o.id=jo.office_id join ezjobs.cities c on c.id=o.city_id join ezjobs.countries co on co.code=c.country_code
    where jo.job_id=j.id and c.id=p_city and c.enabled and co.enabled and (p_west is null or (case when p_west<=p_east then o.coordinates <@ pg_catalog.box(pg_catalog.point(p_west,p_south),pg_catalog.point(p_east,p_north)) else o.coordinates <@ pg_catalog.box(pg_catalog.point(p_west,p_south),pg_catalog.point(180,p_north)) or o.coordinates <@ pg_catalog.box(pg_catalog.point(-180,p_south),pg_catalog.point(p_east,p_north)) end)))
 ), page as (
  select * from eligible where p_before_score is null or score<p_before_score or (score=p_before_score and id>p_after_id)
  order by score desc,id limit p_limit+1
 ), returned as (select * from page order by score desc,id limit p_limit), items as (
  select r.score,r.id,pg_catalog.jsonb_build_object('id',r.id,'title',r.title,'team',r.team,'department',r.department,'workplace',r.workplace,'seniority',r.seniority,'salary_min',r.salary_min,'salary_max',r.salary_max,'currency',r.currency,'published_at',r.published_at,'source_url',r.source_url,'fetched_at',r.fetched_at,'excerpt',left(r.description,480),
   'company',(select pg_catalog.jsonb_build_object('id',c.id,'name',c.name,'website',c.website,'industry',c.industry,'stage',c.stage,'size',c.size,'description',c.description,'brand_color',c.brand_color,'brand_ink',c.brand_ink,'mark',c.mark) from ezjobs.companies c where c.id=r.company_id),
   'offices',(select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',o.id,'city_id',o.city_id,'area',o.area,'lat',o.lat,'lng',o.lng,'location_precision',o.location_precision)), '[]'::jsonb) from ezjobs.job_offices jo join ezjobs.offices o on o.id=jo.office_id where jo.job_id=r.id)) as item from returned r
 ) select pg_catalog.jsonb_build_object('items',coalesce((select pg_catalog.jsonb_agg(item order by score desc,id) from items),'[]'::jsonb),'total',(select count(*) from eligible),'next_cursor',case when (select count(*) from page)>p_limit then (select pg_catalog.jsonb_build_object('score',score,'id',id) from returned order by score,id desc limit 1) else null end) into result;
 return result;
end $$;

-- No caller can execute internal helpers or gain write access through defaults.
revoke all on all functions in schema ezjobs from public,anon,authenticated;
grant execute on function ezjobs.set_saved(text,text,boolean,uuid),ezjobs.update_application(text,bigint,jsonb,uuid) to authenticated;
grant execute on function ezjobs.search_jobs(text,text,text,text,integer,text,integer,numeric,text,double precision,double precision,double precision,double precision,text) to anon,authenticated;
grant execute on all functions in schema ezjobs to service_role;
