-- Eligibility is a title decision, independent of employer industry, contract
-- and geography. Do not change ATS status, saved details or access rules.
create function ezjobs.professional_role(title text) returns boolean
language sql immutable strict parallel safe set search_path='' as $fn$
 select btrim(title) !~* $pattern$\y(?:general application|open application|join our talent|talent (?:pool|community|network)|expression of interest|future opportunities|register your interest|speculative application)\y|\y(?:security guards?|security supervisors?|retail guards?|retail security officers?|unarmed security officers?|armed security officers?|loss prevention (?:agents?|officers?)|asset protection (?:and safety )?specialists?)\y|^(?:(?:full|part)\s*[- ]\s*time |senior |night )?(?:security (?:officers?|agents?)|guards?)(?:$|\s*[(,|]|\s*-(?!\s*classified information))|^(?:(?:senior|lead|head|night|office|commercial|residential|industrial|part[ -]?time|full[ -]?time) )*(?:cleaners?(?!\s+energy)|janitors?|custodians?|housekeepers?|housekeeping attendants?|dishwashers?|dish porters?|kitchen porters?|room attendants?|parking attendants?|valets?)\y|^(?:(?:last[ -]mile|van|bus|taxi|truck|shuttle|tractor|forklift|delivery|heavy equipment|company|local|route|cdl|class [ab]|part[ -]?time|full[ -]?time|hgv) )*(?:drivers?|couriers?)(?:$|\s*[(,|/-]|\s+(?:needed|wanted|cdl|class [ab]))|\y(?:baristas?|cashiers?|bartenders?|waiters?|waitresses|kitchen assistants?|line cooks?|prep cooks?|fast food crew|front desk (?:associates?|agents?|attendants?)|receptionists?)\y|^(?:assistant |senior |retail |liquor )?(?:store (?:manager|associate|assistant|cashier|supervisor)|shift lead|shift supervisor|caf[eé] manager|retail sales associate|shop assistant|shop floor assistant|sales associate \((?:full|part)[ -]time)\y|\y(?:warehouse (?:associates?|operatives?|workers?|pickers?|packers?)|order pickers?|material handlers?|forklift operators?|stock associates?|shelf stackers?|delivery helpers?)\y|\y(?:mechanic|machinists?|welders?|plumbers?|electricians?|carpenters?|construction (?:labou?rers?|workers?)|assembly line workers?|assemblers?|equipment operators?|(?:telematics|solar|cable|hvac) installers?|(?:waste|maintenance|shop|yard|field service|heavy equipment field|diesel fleet|production|assembly|installation|low voltage|service) technicians?)\y$pattern$
$fn$;
revoke all on function ezjobs.professional_role(text) from public,anon,authenticated;

alter table ezjobs.jobs add column professional_role boolean not null default true;
create function ezjobs.classify_role() returns trigger language plpgsql set search_path='' as $fn$
begin
 new.professional_role:=ezjobs.professional_role(new.title);
 return new;
end $fn$;
revoke all on function ezjobs.classify_role() from public,anon,authenticated;
create trigger professional_role_on_write before insert or update of title on ezjobs.jobs
 for each row execute function ezjobs.classify_role();

-- Only changed flags are written. Existing job identity and user history remain intact.
update ezjobs.jobs set professional_role=false
 where not is_illustrative and not ezjobs.professional_role(title);

do $$
declare fn record; body text; anchor text; updated integer:=0;
begin
 for fn in
   select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where (n.nspname='ezjobs' and p.proname in ('_eligible','search_jobs','search_catalogue'))
      or (n.nspname='public' and p.proname in ('ezjobs_geographies','ezjobs_admin_geographies',
       'ezjobs_job_page','ezjobs_directory_batch','ezjobs_directory_rows','ezjobs_public_directory',
       'ezjobs_health','ezjobs_atlas','ezjobs_admin_activity'))
 loop
   body:=pg_get_functiondef(fn.oid);
   anchor:=case when fn.proname='ezjobs_health'
     then 'status=''open'' and not is_illustrative' else 'j.status=''open'' and not j.is_illustrative' end;
   if strpos(body,anchor)=0 then raise exception 'Unexpected eligibility in %',fn.proname; end if;
   execute replace(body,anchor,anchor||' and j.professional_role');
   updated:=updated+1;
 end loop;
 if updated<>12 then raise exception 'Expected 12 eligibility surfaces, got %',updated; end if;
end $$;
