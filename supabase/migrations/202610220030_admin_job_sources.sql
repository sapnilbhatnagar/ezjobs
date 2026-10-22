-- Job sources in the admin portal (22 October 2026): administrators see every employer board,
-- refresh all or one, switch boards off and on, and add employers, without a terminal.
-- Every function checks ezjobs.is_admin() itself; the API adds the same check in front.

-- The collector can be asked for particular boards (an administrator's refresh).
drop function public.ezjobs_claim_sources(integer);
create function public.ezjobs_claim_sources(p_limit integer default 12,p_ids text[] default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare token uuid:=gen_random_uuid(); result jsonb; begin
 if p_limit is null or p_limit<1 or p_limit>60 then raise exception 'Claim up to 60 sources'; end if;
 if p_ids is not null and pg_catalog.cardinality(p_ids)>60 then raise exception 'Claim up to 60 sources'; end if;
 with wanted as (select id from ezjobs.sources where enabled and next_poll_at<=now() and (lease_expires_at is null or lease_expires_at<now()) and (p_ids is null or id=any(p_ids)) order by next_poll_at,id limit p_limit for update skip locked), claimed as (
  update ezjobs.sources s set lease_token=token,lease_expires_at=now()+interval '2 minutes' from wanted w where s.id=w.id returning s.*)
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',s.id,'provider',s.provider,'slug',s.slug,'company_id',s.company_id,'company_name',c.name,'website',c.website,'lease',token,'feed_hash',s.feed_hash,
 'locations',(select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('office_id',o.id,'city_id',ct.id,'name',ct.name,'country',co.name,'country_code',co.code)),'[]'::jsonb) from ezjobs.source_offices so join ezjobs.offices o on o.id=so.office_id join ezjobs.cities ct on ct.id=o.city_id join ezjobs.countries co on co.code=ct.country_code where so.source_id=s.id and ct.enabled and co.enabled))),'[]'::jsonb)
 into result from claimed s join ezjobs.companies c on c.id=s.company_id;
 return result;
end $$;
revoke all on function public.ezjobs_claim_sources(integer,text[]) from public,anon,authenticated;
grant execute on function public.ezjobs_claim_sources(integer,text[]) to service_role;

-- The board's own public page, for the admin table.
create function ezjobs.board_url(p_provider text,p_slug text) returns text
language sql immutable set search_path='' as $$
 select case p_provider
  when 'greenhouse' then 'https://job-boards.greenhouse.io/'||p_slug
  when 'lever' then 'https://jobs.lever.co/'||p_slug
  when 'ashby' then 'https://jobs.ashbyhq.com/'||p_slug
  when 'workable' then 'https://apply.workable.com/'||p_slug||'/'
  when 'smartrecruiters' then 'https://careers.smartrecruiters.com/'||p_slug
  when 'recruitee' then 'https://'||p_slug||'.recruitee.com/'
  when 'breezy' then 'https://'||p_slug||'.breezy.hr/'
  when 'workday' then 'https://'||split_part(p_slug,'/',1)||'.'||coalesce(nullif(split_part(p_slug,'/',3),''),'wd1')||'.myworkdayjobs.com/'||split_part(p_slug,'/',2)
 end
$$;

create function public.ezjobs_admin_sources(p_search text default '',p_filter text default 'all',p_limit integer default 100,p_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path='' set statement_timeout='8s' as $$
declare q text:=lower(coalesce(p_search,'')); result jsonb; begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 if p_limit<1 or p_limit>500 or p_offset<0 or length(q)>120 or p_filter not in ('all','failing','disabled','due','quiet') then raise exception using errcode='22023',message='Invalid page'; end if;
 with boards as (
  select s.*,c.name as company_name,
   (select count(*) from ezjobs.jobs j where j.source_provider=s.provider and j.source_board=s.slug and j.status='open' and not j.is_illustrative and j.published_at>=now()-interval '21 days') as fresh
  from ezjobs.sources s join ezjobs.companies c on c.id=s.company_id
  where (q='' or lower(c.name) like '%'||q||'%' or lower(s.slug) like '%'||q||'%' or s.provider=q)
 ), shown as (
  select * from boards b where case p_filter when 'failing' then b.enabled and b.status='retry' when 'disabled' then not b.enabled when 'due' then b.enabled and b.next_poll_at<=now() when 'quiet' then b.enabled and b.fresh=0 else true end
 )
 select pg_catalog.jsonb_build_object(
  'summary',(select pg_catalog.jsonb_build_object(
    'boards',count(*) filter (where enabled),'disabled',count(*) filter (where not enabled),
    'failing',count(*) filter (where enabled and status='retry'),'due',count(*) filter (where enabled and next_poll_at<=now()),
    'last_read',max(last_ok_at),'companies',count(distinct company_id) filter (where enabled),
    'reads_24h',(select count(*) from ezjobs.ingestion_runs r where r.started_at>now()-interval '24 hours'),
    'fresh',(select count(*) from ezjobs.jobs j where j.status='open' and not j.is_illustrative and j.published_at>=now()-interval '21 days'),
    'posted_today',(select count(*) from ezjobs.jobs j where j.status='open' and not j.is_illustrative and j.posted_precision<>'unknown' and j.published_at>=now()-interval '24 hours'),
    'open',(select count(*) from ezjobs.jobs j where j.status='open' and not j.is_illustrative)) from ezjobs.sources),
  'total',(select count(*) from shown),
  'rows',coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'id',r.id,'provider',r.provider,'slug',r.slug,'company_id',r.company_id,'company_name',r.company_name,'enabled',r.enabled,'status',r.status,
    'open',r.open_count,'fresh',r.fresh,'board_total',r.board_total,'last_ok_at',r.last_ok_at,'next_poll_at',r.next_poll_at,
    'last_error',r.last_error,'fail_streak',r.fail_streak,'url',ezjobs.board_url(r.provider,r.slug)) order by r.ord,r.company_name,r.id)
   from (select *,case when enabled and status='retry' then 0 else 1 end as ord from shown order by case when enabled and status='retry' then 0 else 1 end,company_name,id limit p_limit offset p_offset) r),'[]'::jsonb)
 ) into result;
 return result;
end $$;

-- Mark boards due now; the collector (or an administrator's run) reads them.
create function public.ezjobs_admin_queue_sources(p_ids text[] default null) returns integer
language plpgsql security definer set search_path='' as $$
declare n integer; begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 if p_ids is not null and pg_catalog.cardinality(p_ids)>500 then raise exception using errcode='22023',message='Too many boards'; end if;
 update ezjobs.sources set next_poll_at=now() where enabled and (p_ids is null or id=any(p_ids)) and (lease_expires_at is null or lease_expires_at<now());
 get diagnostics n=row_count;
 return n;
end $$;

create function public.ezjobs_admin_set_source(p_id text,p_enabled boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s ezjobs.sources; begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 update ezjobs.sources set enabled=p_enabled,next_poll_at=case when p_enabled then now() else next_poll_at end,
  last_error=case when p_enabled then null else 'disabled_by_admin' end,lease_token=null,lease_expires_at=null
 where id=p_id returning * into s;
 if s.id is null then raise exception using errcode='P0002',message='No such board'; end if;
 return pg_catalog.jsonb_build_object('id',s.id,'enabled',s.enabled);
end $$;

-- Add an employer's board. A company with the same name is reused, so a second board can be added
-- for an employer already listed. The API places the office (a stable city-wide position).
create function public.ezjobs_admin_add_source(p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_provider text:=p->>'provider'; v_slug text:=p->>'slug'; v_name text:=btrim(coalesce(p->>'name',''));
 v_website text:=p->>'website'; v_lat float8:=(p->>'lat')::float8; v_lng float8:=(p->>'lng')::float8;
 v_company text; v_office text; v_source text; v_who text;
begin
 if not ezjobs.is_admin() then raise exception using errcode='42501',message='Administrator access only'; end if;
 if v_provider not in ('greenhouse','lever','ashby','workable','smartrecruiters','workday','recruitee','breezy')
  or v_slug is null or v_slug!~'^[A-Za-z0-9][A-Za-z0-9_/-]{0,119}$'
  or length(v_name) not between 1 and 180 or v_website is null or v_website!~'^https://[^ ]{3,}$' or length(v_website)>300
  or v_lat is null or v_lng is null or v_lat not between 51.25 and 51.75 or v_lng not between -0.6 and 0.4
  or coalesce(p->>'company_id','')!~'^[a-z0-9-]{1,90}$'
 then raise exception using errcode='22023',message='Check the employer details'; end if;
 v_source:=v_provider||':'||v_slug;
 if exists(select 1 from ezjobs.sources s where s.id=v_source or (s.provider=v_provider and s.slug=v_slug)) then
  raise exception using errcode='23505',message='That board is already listed';
 end if;
 select c.id into v_company from ezjobs.companies c where lower(c.name)=lower(v_name) order by c.id limit 1;
 if v_company is null then
  v_company:=p->>'company_id';
  if exists(select 1 from ezjobs.companies c where c.id=v_company) then v_company:=left(v_company,90)||'-'||v_provider; end if;
  insert into ezjobs.companies(id,name,website,mark) values(v_company,v_name,v_website,upper(left(v_name,1)));
 end if;
 select o.id into v_office from ezjobs.offices o where o.company_id=v_company and o.city_id='london' order by o.id limit 1;
 if v_office is null then
  v_office:='london-'||v_company;
  insert into ezjobs.offices(id,company_id,city_id,area,lat,lng,location_precision,source_reference)
  values(v_office,v_company,'london','London',v_lat,v_lng,'city','London city-wide display layout v1; office location unconfirmed');
 end if;
 select u.email into v_who from auth.users u where u.id=auth.uid();
 insert into ezjobs.sources(id,company_id,provider,slug,provenance,identity_status)
 values(v_source,v_company,v_provider,v_slug,'Added in the admin portal by '||coalesce(v_who,'an administrator')||' on '||to_char(now(),'YYYY-MM-DD'),'curated');
 insert into ezjobs.source_offices(source_id,office_id) values(v_source,v_office);
 return pg_catalog.jsonb_build_object('source_id',v_source,'company_id',v_company,'office_id',v_office);
end $$;

revoke all on function ezjobs.board_url(text,text),public.ezjobs_admin_sources(text,text,integer,integer),public.ezjobs_admin_queue_sources(text[]),
 public.ezjobs_admin_set_source(text,boolean),public.ezjobs_admin_add_source(jsonb) from public,anon;
grant execute on function public.ezjobs_admin_sources(text,text,integer,integer),public.ezjobs_admin_queue_sources(text[]),
 public.ezjobs_admin_set_source(text,boolean),public.ezjobs_admin_add_source(jsonb) to authenticated,service_role;
