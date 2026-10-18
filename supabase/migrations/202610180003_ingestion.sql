-- Only service-role ingestion can write the canonical catalogue.
create function public.ezjobs_ingest(p_board text,p_jobs jsonb,p_fetched_count integer,p_started_at timestamptz,p_run uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare company text; office text; count integer; prior integer; closed integer; begin
 if p_board not in ('monzo','deliveroo') or pg_catalog.jsonb_typeof(p_jobs)<>'array' or pg_catalog.jsonb_array_length(p_jobs)>2000 or p_fetched_count<pg_catalog.jsonb_array_length(p_jobs) or p_fetched_count>10000 or p_started_at is null or p_run is null then raise exception using errcode='22023',message='Invalid ingestion batch'; end if;
 if not pg_catalog.pg_try_advisory_xact_lock(pg_catalog.hashtextextended('greenhouse:'||p_board,3812)) then raise exception using errcode='55P03',message='This board is already refreshing'; end if;
 if exists(select 1 from ezjobs.ingestion_runs where id=p_run and status='success') then return pg_catalog.jsonb_build_object('already_applied',true); end if;
 if exists(select 1 from ezjobs.ingestion_runs where provider='greenhouse' and board=p_board and status='success' and started_at>p_started_at) then raise exception using errcode='40001',message='A newer board snapshot has already been applied'; end if;
 company:=p_board;office:='london-'||p_board;
 if not exists(select 1 from ezjobs.offices where id=office and company_id=company and city_id='london') then raise exception using errcode='P0002',message='Source company is not configured'; end if;
 count:=pg_catalog.jsonb_array_length(p_jobs);
 select count(*) into prior from ezjobs.jobs where source_provider='greenhouse' and source_board=p_board and status='open';
 if count=0 and prior>0 then raise exception using errcode='22023',message='An empty feed requires review before closing existing roles'; end if;
 if exists(select 1 from pg_catalog.jsonb_to_recordset(p_jobs) as j(id text,source_job_id text,source_url text,title text,description text) where j.id<>'greenhouse-'||p_board||'-'||j.source_job_id or j.source_job_id!~'^[0-9]{1,20}$' or j.source_url<>'https://job-boards.greenhouse.io/'||p_board||'/jobs/'||j.source_job_id or j.title is null or j.description is null) then raise exception using errcode='22023',message='Invalid source identity'; end if;
 insert into ezjobs.ingestion_runs(id,provider,board,started_at,status,fetched_count) values(p_run,'greenhouse',p_board,p_started_at,'running',p_fetched_count);
 insert into ezjobs.jobs(id,company_id,title,team,department,workplace,seniority,location_label,description,search_text,source_provider,source_board,source_job_id,source_url,published_at,fetched_at,status)
 select j.id,company,j.title,j.team,j.department,j.workplace,j.seniority,j.location_label,j.description,j.search_text,'greenhouse',p_board,j.source_job_id,j.source_url,j.published_at,p_started_at,'open'
 from pg_catalog.jsonb_to_recordset(p_jobs) as j(id text,title text,team text,department text,workplace text,seniority text,location_label text,description text,search_text text,source_job_id text,source_url text,published_at timestamptz)
 on conflict(id) do update set title=excluded.title,team=excluded.team,department=excluded.department,workplace=excluded.workplace,seniority=excluded.seniority,location_label=excluded.location_label,description=excluded.description,search_text=excluded.search_text,published_at=excluded.published_at,fetched_at=excluded.fetched_at,status='open',updated_at=now();
 insert into ezjobs.job_offices(job_id,office_id) select j->>'id',office from pg_catalog.jsonb_array_elements(p_jobs) j on conflict do nothing;
 update ezjobs.jobs set status='closed',updated_at=now() where source_provider='greenhouse' and source_board=p_board and status='open' and not exists(select 1 from pg_catalog.jsonb_array_elements(p_jobs) j where j->>'id'=ezjobs.jobs.id);
 get diagnostics closed=row_count;
 update ezjobs.ingestion_runs set status='success',finished_at=now(),accepted_count=count where id=p_run;
 return pg_catalog.jsonb_build_object('accepted',count,'closed',closed,'fetched',p_fetched_count);
end $$;
revoke all on function public.ezjobs_ingest(text,jsonb,integer,timestamptz,uuid) from public,anon,authenticated;
grant execute on function public.ezjobs_ingest(text,jsonb,integer,timestamptz,uuid) to service_role;
-- The first geography is data, not a hardcoded service constraint.
insert into ezjobs.countries(code,name,enabled) values('GB','United Kingdom',true);
insert into ezjobs.cities(id,country_code,name,timezone,currency,lat,lng,zoom,enabled) values('london','GB','London','Europe/London','GBP',51.518,-0.111,13.25,true);
insert into ezjobs.companies(id,name,website,industry,description,brand_color,brand_ink,mark) values
 ('monzo','Monzo','https://monzo.com','Banking','Explore current opportunities listed by Monzo.','#ff796b','#282d2a','m'),
 ('deliveroo','Deliveroo','https://deliveroo.co.uk','Delivery','Explore current opportunities listed by Deliveroo.','#77ddd4','#244a44','d');
-- City-level positions until office addresses are verified. No invented offices.
insert into ezjobs.offices(id,company_id,city_id,area,lat,lng,location_precision) values
 ('london-monzo','monzo','london','London',51.518,-0.111,'city'),
 ('london-deliveroo','deliveroo','london','London',51.518,-0.111,'city');
