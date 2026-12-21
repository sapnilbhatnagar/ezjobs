// Match the function of a role. Company sector, location and working hours do
// not determine eligibility. Keep ambiguous titles for review. The database
// stores the same decision on write to avoid regex scans in public searches.
export const roleExclusions = [
  /\b(?:workplace porters?|plant care technicians?|site labou?rers?|(?:trainee )?busbar fabricators?|paint sprayers?|electrical control panel technicians?)\b/i,
  /^\s*(?:test|dummy)(?:\s+(?:job(?:\s+posting)?|role|position|posting))?\s*$/i,
  /\b(?:care assistants?|home health aides?|caregivers?|(?:care|reablement|residential) support workers?|phlebotomists?|packaging specialists?|warehouse labou?rers?|stockroom associates?|retail fulfil+ment supervisors?)\b/i,
  /^(?:sales (?:&|and) service lead|sales associate, (?:full|part)[ -]time|dashmart shift lead|member experience associate)(?:$|\s*[-–(,|])/i,
  /\b(?:future (?:openings?|roles?|positions?|opportunit(?:y|ies|es))|general (?:interest|applications?)|expressions? of interest|(?:recruitment|recruiting|hiring|talent|candidate) pipelines?|talent banks?|speculative applications?)\b/i,
  /(?:^pipeline\s*[-–:|]|[-–:|]\s*pipeline\s*$|\(pipeline\)\s*$)/i,
  /\b(?:(?:field |manual |equipment |structure |cable |solar |hvac |electrical |site )?installers?|field installation (?:specialists?|engineers?)|(?:field|facilities|refrigeration|campervan|rv|warehouse|tool trailer) technicians?|warehouse (?:team )?leads?|apply now! security officers?)\b/i,
  /^(?:assistant )?store (?:directors?|managers?)_/i,
  /\b(?:general application|open application|join our talent|talent (?:pool|community|network)|expression of interest|future opportunities|register your interest|speculative application)\b/i,
  /\b(?:security (?:rover )?guards?|security supervisors?|retail guards?|retail security officers?|unarmed security officers?|armed security officers?|loss prevention (?:agents?|officers?)|asset protection (?:and safety )?specialists?)\b/i,
  /^(?:(?:full|part)\s*[- ]\s*time |senior |night |evergreen\s*[-–]\s*|gate |lobby \/ mobile |mobile |patrol )*(?:security (?:officers?|agents?)|guards?)(?:$|\s*[(,|]|\s*[-–](?!\s*classified information)| road supervisor\b)/i,
  /^(?:(?:senior|lead|head|night|office|commercial|residential|industrial|part[ -]?time|full[ -]?time) )*(?:cleaners?(?!\s+energy)|janitors?|custodians?|housekeepers?|housekeeping attendants?|dishwashers?|dish porters?|kitchen porters?|room attendants?|parking attendants?|valets?)\b/i,
  /^(?:(?:last[ -]mile|van|bus|taxi|truck|shuttle|tractor|forklift|delivery|heavy equipment|company|local|route|(?:non-)?cdl|district|regional|reach|class [ab]|part[ -]?time|full[ -]?time|hgv) )*(?:drivers?|couriers?)(?:$|\s*[(,|/-]|\s+(?:needed|wanted|cdl|class [ab]))/i,
  /^(?:temporary |part[ -]?time |full[ -]?time )?(?:porters?|sous chefs?|breakfast chefs?)(?:$|\s*[(,|/-])/i,
  /\b(?:baristas?|cashiers?|bartenders?|waiters?|waitresses|kitchen assistants?|line cooks?|prep cooks?|fast food crew|front desk (?:associates?|agents?|attendants?)|receptionists?)\b/i,
  /^(?:assistant |senior |retail |liquor )?(?:store (?:manager|associate|assistant|cashier|supervisor)|shift lead|shift supervisor|caf[eé] manager|retail sales associate|shop assistant|shop floor assistant|sales associate \((?:full|part)[ -]time)\b/i,
  /\b(?:warehouse (?:(?:returns )?associates?|operatives?|workers?|pickers?|packers?)|order pickers?|material handlers?|forklift operators?|stock associates?|shelf stackers?|delivery helpers?)\b/i,
  /\b(?:mechanic|machinists?|welders?|plumbers?|electricians?|carpenters?|construction (?:labou?rers?|workers?)|assembly line workers?|assemblers?|equipment operators?|(?:telematics|solar|cable|hvac) installers?|(?:waste|maintenance|shop|yard|field service|heavy equipment field|diesel fleet|production|assembly|installation|low voltage|service) technicians?)\b/i,
  /\b(?:verk[aä]ufer|verkaufsaushilfe|aushilfe|minijob|reinigungskr[aä]ft|pflegehilfskr[aä]ft|lkw[- ]fahrer|berufskraftfahrer|lagerist|fachlagerist|lagermitarbeiter|lagerhelfer|kellner|servicekr[aä]ft|elektriker|schlosser|dependient[ea]|vendedor[/ ]a|cajer[oa]|repartidor|camarer[oa]|cociner[oa]|mozo|limpieza|magazzinier|commess[oa]|camerier|cuoco|addett[oaie](?:[/][aeio])? (?:alle |alla |ai )?(?:vendit|magazzin|inventar|pulizi|cassa|sala|cucina|ristorazione|logistica|rifornimento)|vendeu(?:r|se)|caissi|cuisinier|magasinier|livreu(?:r|se)|verkoopster|verkoopsmedewerker|winkelmedewerker|magazijn|schoonma|bezorger|werkend kok|undersk[oö]tersk|v[aå]rdbitr[aä]d|lagermedarbet|lagerarbet|chauff(?:[oö]r|eur)|st[aä]dare|mekaniker|mont[oö]r|butikss[aä]lj|butikksel|butiksmedarbet)/i,
];
export function professionalRole(title: string) {
  return !roleExclusions.some((pattern) => pattern.test(title.trim()));
}
