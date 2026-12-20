-- Match the feed screen without closing or deleting tracked positions.
create or replace function ezjobs.professional_role(title text) returns boolean
language sql immutable strict parallel safe set search_path='' as $fn$
 select btrim(title) !~* $pattern$\y(?:care assistants?|home health aides?|caregivers?|(?:care|reablement|residential) support workers?|phlebotomists?|packaging specialists?|warehouse labou?rers?|stockroom associates?|retail fulfil+ment supervisors?)\y|^(?:sales (?:&|and) service lead|sales associate, (?:full|part)[ -]time|dashmart shift lead|member experience associate)(?:$|\s*[-–(,|])|\y(?:future (?:openings?|roles?|positions?|opportunit(?:y|ies|es))|general (?:interest|applications?)|expressions? of interest|(?:recruitment|recruiting|hiring|talent|candidate) pipelines?|talent banks?|speculative applications?)\y|(?:^pipeline\s*[-–:|]|[-–:|]\s*pipeline\s*$|\(pipeline\)\s*$)|\y(?:(?:field |manual |equipment |structure |cable |solar |hvac |electrical |site )?installers?|field installation (?:specialists?|engineers?)|(?:field|facilities|refrigeration|campervan|rv|warehouse|tool trailer) technicians?|warehouse (?:team )?leads?|apply now! security officers?)\y|^(?:assistant )?store (?:directors?|managers?)_|\y(?:general application|open application|join our talent|talent (?:pool|community|network)|expression of interest|future opportunities|register your interest|speculative application)\y|\y(?:security (?:rover )?guards?|security supervisors?|retail guards?|retail security officers?|unarmed security officers?|armed security officers?|loss prevention (?:agents?|officers?)|asset protection (?:and safety )?specialists?)\y|^(?:(?:full|part)\s*[- ]\s*time |senior |night |evergreen\s*[-–]\s*|gate |lobby \/ mobile |mobile |patrol )*(?:security (?:officers?|agents?)|guards?)(?:$|\s*[(,|]|\s*[-–](?!\s*classified information)| road supervisor\y)|^(?:(?:senior|lead|head|night|office|commercial|residential|industrial|part[ -]?time|full[ -]?time) )*(?:cleaners?(?!\s+energy)|janitors?|custodians?|housekeepers?|housekeeping attendants?|dishwashers?|dish porters?|kitchen porters?|room attendants?|parking attendants?|valets?)\y|^(?:(?:last[ -]mile|van|bus|taxi|truck|shuttle|tractor|forklift|delivery|heavy equipment|company|local|route|(?:non-)?cdl|district|regional|reach|class [ab]|part[ -]?time|full[ -]?time|hgv) )*(?:drivers?|couriers?)(?:$|\s*[(,|/-]|\s+(?:needed|wanted|cdl|class [ab]))|^(?:temporary |part[ -]?time |full[ -]?time )?(?:porters?|sous chefs?|breakfast chefs?)(?:$|\s*[(,|/-])|\y(?:baristas?|cashiers?|bartenders?|waiters?|waitresses|kitchen assistants?|line cooks?|prep cooks?|fast food crew|front desk (?:associates?|agents?|attendants?)|receptionists?)\y|^(?:assistant |senior |retail |liquor )?(?:store (?:manager|associate|assistant|cashier|supervisor)|shift lead|shift supervisor|caf[eé] manager|retail sales associate|shop assistant|shop floor assistant|sales associate \((?:full|part)[ -]time)\y|\y(?:warehouse (?:(?:returns )?associates?|operatives?|workers?|pickers?|packers?)|order pickers?|material handlers?|forklift operators?|stock associates?|shelf stackers?|delivery helpers?)\y|\y(?:mechanic|machinists?|welders?|plumbers?|electricians?|carpenters?|construction (?:labou?rers?|workers?)|assembly line workers?|assemblers?|equipment operators?|(?:telematics|solar|cable|hvac) installers?|(?:waste|maintenance|shop|yard|field service|heavy equipment field|diesel fleet|production|assembly|installation|low voltage|service) technicians?)\y$pattern$
$fn$;

-- Only newly excluded titles change. Preserve status, applications and saves.
update ezjobs.jobs set professional_role=false
 where professional_role and not is_illustrative and not ezjobs.professional_role(title);

-- The official Lever board and employer posting copy both identify Capital.com.
-- Keep its stable company key, offices, entitlements, jobs and tracker history.
do $$
begin
 if exists(select from ezjobs.sources where id='lever:capital' and company_id='lever-capital'
    and provider='lever' and slug='capital') and not exists(
     select from ezjobs.company_sponsors where company_id='lever-capital'
   ) then
  update ezjobs.companies set name='Capital.com',description=replace(description,'Capital One','Capital.com')
   where id='lever-capital' and name='Capital One' and website='https://jobs.lever.co/capital';
  if found then
   update ezjobs.jobs set search_text=regexp_replace(search_text,'^Capital One ','Capital.com ')
    where company_id='lever-capital' and search_text like 'Capital One %' and status='open';
  end if;
 end if;
end $$;

-- Re-read only affected boards. No global invalidation of conditional requests.
-- Explicitly reviewed regions carry their original text and no office.
with reviewed(id, labels) as (values
 ('greenhouse:stackadapt','{"Quebec, Canada":"CA"}'::jsonb),
 ('lever:eu/ivcevidensia','{"Remote, England, England":"GB"}'::jsonb),
 ('greenhouse:mindfoundry','{"Oxford / Hybrid , England, United Kingdom":"GB"}'::jsonb),
 ('ashby:kong','{"England, United Kingdom; Sweden":"GB","France; England, United Kingdom":"GB"}'::jsonb),
 ('greenhouse:mongodb','{}'::jsonb),
 ('greenhouse:aloyoga','{}'::jsonb),
 ('lever:capital','{}'::jsonb)
)
update ezjobs.sources s set reviewed_regions=s.reviewed_regions||r.labels,feed_hash=null,
 next_poll_at=least(s.next_poll_at,now())
from reviewed r where r.id=s.id and s.enabled and not exists(
 select from jsonb_each_text(r.labels) x where s.reviewed_regions ? x.key
 and s.reviewed_regions->>x.key<>x.value);
