-- Reject anything outside the same narrow fallback as the scheduled
-- collector. Preserve the exact-label review path and the existing lease.
set lock_timeout='2s';
create function ezjobs.uk_technology_role(s ezjobs.sources, j jsonb, started timestamptz)
returns boolean language sql stable strict set search_path='' as $fn$
 select coalesce(
   s.enabled and s.provider in ('ashby','greenhouse','lever','workable','teamtailor')
   and (s.reviewed_regions @? '$.* ? (@ == "GB")' or exists(
     select 1 from ezjobs.source_offices so join ezjobs.offices o on o.id=so.office_id
       join ezjobs.cities c on c.id=o.city_id
      where so.source_id=s.id and c.country_code='GB'))
   and not (s.reviewed_regions ? (j->>'location_label'))
   and j->>'listing_country'='GB'
   and j->>'location_label' ~* $label$^(?:[a-z][a-z .'-]{0,56}, (?:England, |Northern Ireland, |Scotland, |Wales, )?)?(?:United Kingdom|UK|GB)$$label$
   and j->>'location_label' !~* $conflict$\y(?:nhs|excluding|except|outside|not|non|without|anywhere|worldwide|global|new south wales|australia|canada|ontario|united states|usa|india|germany|france|spain|new york|new london)\y$conflict$
   and j->>'title' ~* $tech$\y(?:(?:software|data|platform|security|site reliability|machine learning|ai|devops|cloud|infrastructure|systems|network|qa|full[ -]?stack|back[ -]?end|front[ -]?end) (?:engineer|developer|architect|analyst|scientist)|engineering manager|data pipeline engineer|machine learning research scientist|member of technical staff)\y$tech$
   and j->>'title' !~* $nhs$\ynhs\y$nhs$
   and (j->>'published_at')::timestamptz >= started-interval '21 days'
   and j->>'source_job_id' ~ '^[a-zA-Z0-9_-]{1,120}$'
   and case s.provider
    when 'ashby' then path='https://jobs.ashbyhq.com/'||s.slug||'/'||jid
    when 'lever' then path=case when s.slug like 'eu/%'
       then 'https://jobs.eu.lever.co/'||substr(s.slug,4)||'/'||jid
       else 'https://jobs.lever.co/'||s.slug||'/'||jid end
    when 'greenhouse' then path in (
       'https://job-boards.greenhouse.io/'||s.slug||'/jobs/'||jid,
       'https://job-boards.eu.greenhouse.io/'||s.slug||'/jobs/'||jid,
       'https://boards.greenhouse.io/'||s.slug||'/jobs/'||jid)
    when 'workable' then path in ('https://apply.workable.com/j/'||jid,
       'https://apply.workable.com/'||s.slug||'/j/'||jid)
    when 'teamtailor' then path='https://'||s.slug||'.teamtailor.com/jobs/'||jid
       or starts_with(path,'https://'||s.slug||'.teamtailor.com/jobs/'||jid||'-')
    else false end,
 false) from (select rtrim(split_part(split_part(j->>'source_url','?',1),'#',1),'/') path,
 j->>'source_job_id' jid) t
$fn$;
revoke all on function ezjobs.uk_technology_role(ezjobs.sources,jsonb,timestamptz) from public, anon, authenticated;

do $$
declare
 body text:=pg_get_functiondef('public.ezjobs_reconcile_source(text,uuid,jsonb,integer,timestamptz,uuid,text,integer,jsonb)'::regprocedure);
 anchor text:=$match$(s.reviewed_regions->>(j->>'location_label')) is distinct from j->>'listing_country'$match$;
 collect text:=$collect$select coalesce(array_agg(j->>'id'),'{}'::text[]) into ids from pg_catalog.jsonb_array_elements(p_jobs) j;$collect$;
begin
 if strpos(body,collect)=0 or strpos(body,'declare s ezjobs.sources;')=0 or strpos(body,anchor)=0 then raise exception 'Unknown review gate'; end if;
 -- Count alongside the existing ID pass. A surge or storage emergency
 -- must roll back the whole read, never submit a truncated snapshot.
 body:=replace(body,'declare s ezjobs.sources;', 'declare auto_count integer; s ezjobs.sources;');
 body:=replace(body,collect,$guard$
 select coalesce(array_agg(j->>'id'),'{}'::text[]),
   count(*) filter (where j->>'location_scope'='regional'
     and not (s.reviewed_regions ? (j->>'location_label')))
 into ids,auto_count from pg_catalog.jsonb_array_elements(p_jobs) j;
 if auto_count>0 then
   if auto_count>100 or pg_database_size(current_database()) + 24000::bigint*auto_count >= 450000000 then
     raise exception 'Review UK intake capacity';
   end if;
 end if;$guard$);
 execute replace(body,anchor,'('||anchor||' and not ezjobs.uk_technology_role(s,j,p_started_at))');
end $$;
