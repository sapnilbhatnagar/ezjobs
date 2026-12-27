// Job title families for the job index. Each family is one exact question a person asks
// ("data analyst jobs in Dublin"), so its name must read naturally before the word "jobs".
// Order matters: a specific family always comes before the general one that also matches.
import { professionalRole } from "../jobScope.ts";

export interface Family { slug: string; name: string; group: string; /** Spelled another way in the UK and Ireland. */ british?: string }
type Row = [slug: string, name: string, group: string, match: RegExp, british?: string];
const table: Row[] = [
  // Software, data and IT
  ["machine-learning-engineer", "machine learning engineer", "Data and AI", /\bmachine learning\b|\bml\b(?! ?[0-9])|\bmlops\b|deep learning|computer vision|\bnlp\b/i],
  ["ai-engineer", "AI engineer", "Data and AI", /\b(?:ai|genai|llm|agentic)\b.{0,24}\b(?:engineer|developer|architect|scientist|specialist|researcher|entwickler)|\bki[- ]?(?:engineer|entwickler|spezialist)|artificial intelligence|\bprompt engineer/i],
  ["data-scientist", "data scientist", "Data and AI", /\bdata scien|\bdecision scien|\bapplied scientist/i],
  ["data-engineer", "data engineer", "Data and AI", /\bdata (?:platform |pipeline |warehouse )?engineer|\banalytics engineer|\betl\b|\bbig data\b|\bdata architect|\bdata warehouse/i],
  ["data-analyst", "data analyst", "Data and AI", /\bdata (?:quality |insights? |reporting |& \w+ |and \w+ )?analy(?:st|tics|sis)|\bdatenanaly|\banalytics (?:analyst|manager|lead|specialist|consultant|associate|director)|\binsights? (?:analyst|manager)|\bdata-?analist/i],
  ["business-intelligence", "business intelligence", "Data and AI", /\bbusiness intelligence\b|\bbi (?:developer|analyst|engineer|consultant|manager|specialist|entwickler)|\bpower ?bi\b|\btableau\b/i],
  ["site-reliability-engineer", "site reliability engineer", "Software and IT", /\bsite reliability|\bsre\b/i],
  ["devops-engineer", "DevOps engineer", "Software and IT", /\bdev(?:sec)?ops\b|\bplatform engineer|\binfrastructure engineer|\bkubernetes\b|\bbuild (?:and|&) release/i],
  ["cloud-engineer", "cloud engineer", "Software and IT", /\bcloud\b.{0,24}\b(?:engineer|architect|developer|specialist|administrator|consultant|operations|entwickler)|\b(?:aws|azure|gcp)\b/i],
  ["security-engineer", "cyber security", "Software and IT", /\bcyber|\b(?:information|it|network|cloud|application|product|data)[ -]?security\b|(?<!physical |social |industrial )\bsecurity (?:engineer|architect|analyst|operations|consultant|researcher)|\bpenetration test|\bsoc analyst|\binfosec|\bciso\b|\biam (?:engineer|analyst)|\bthreat (?:intel|hunt|detect)/i],
  ["android-developer", "Android developer", "Software and IT", /\bandroid\b/i],
  ["ios-developer", "iOS developer", "Software and IT", /\bios\b(?!-)|\bswift\b/i],
  ["mobile-developer", "mobile developer", "Software and IT", /\bmobile (?:app |application |software )?(?:engineer|developer|entwickler)|\bflutter\b|\breact native\b/i],
  ["full-stack-engineer", "full stack engineer", "Software and IT", /\bfull[ -]?stack\b/i],
  ["backend-engineer", "backend engineer", "Software and IT", /\bback[ -]?end\b/i],
  ["frontend-engineer", "frontend engineer", "Software and IT", /\bfront[ -]?end\b|\breact (?:developer|engineer)|\bui (?:engineer|developer)|\bangular\b/i],
  ["embedded-engineer", "embedded software engineer", "Software and IT", /\bembedded\b|\bfirmware\b/i],
  ["game-developer", "game developer", "Software and IT", /\bgame(?:play|s)?\b.{0,20}\b(?:engineer|developer|programmer|designer|artist|producer|entwickler)|\bunity (?:developer|engineer)|\bunreal\b/i],
  ["java-developer", "Java developer", "Software and IT", /\bjava\b/i],
  ["python-developer", "Python developer", "Software and IT", /\bpython\b/i],
  ["dotnet-developer", ".NET developer", "Software and IT", /(?:^|[^a-z])\.net\b|\bc#/i],
  // PHP/IOP and IOP/PHP are clinical programmes. PHP, IN, ID is a market list.
  ["php-developer", "PHP developer", "Software and IT", /\b(?:laravel|symfony)\b|(?<!\biop\s*\/\s*)\bphp\b(?!\s*(?:\/\s*iop\b|,\s*in\s*,\s*id\b))/i],
  ["web-developer", "web developer", "Software and IT", /\bweb ?(?:developer|engineer|entwickler|designer)|\bwordpress\b/i],
  ["sap-consultant", "SAP", "Software and IT", /\bsap\b|\babap\b|\bs\/?4 ?hana\b/i],
  ["salesforce", "Salesforce", "Software and IT", /\bsalesforce\b/i],
  ["qa-engineer", "QA engineer", "Software and IT", /\bqa\b|\bsdet\b|\btest(?:ing)? (?:automation|analyst|lead|manager)|\b(?:software|automation) test|\bsoftwaretest|\btester\b|\bquality assurance (?:engineer|analyst|tester)|\btestautomat/i],
  ["software-engineer", "software engineer", "Software and IT", /\bsoftware\b.{0,28}\b(?:engineer|developer|architect|entwickler|ontwikkelaar|ingenieur)|\bsoftware-?(?:entwickler|ontwikkelaar|architekt)|\bprogrammer\b|\bmember of technical staff|\bapplications? (?:developer|engineer)|\bd[ée]veloppeur|\bdesarrollador|\bfull[ -]?stack|\bback[ -]?end|\bfront[ -]?end|\banwendungsentwick|\b(?:java|python|c\+\+|\.net|php|golang|ruby|node\.?js|typescript|rust) (?:engineer|developer|entwickler)/i],
  ["engineering-manager", "engineering manager", "Software and IT", /\bengineering (?:manager|director|lead)|\b(?:head|director|vp|vice president),? (?:of )?engineering|\bcto\b|\bchief technology|\btech(?:nical)? lead\b|\bteam ?lead(?:er)? (?:software|development)|\b(?:software|applications?|web|app|it|systems?|technical|game|platform|mobile) development manager\b/i],
  ["solutions-architect", "solutions architect", "Software and IT", /\bsolutions? architect|\benterprise architect|\btechnical architect|\bsystems? architect|\bit[- ]?archite[ck]t/i],
  ["solutions-engineer", "solutions engineer", "Software and IT", /\bsolutions? (?:engineer|consultant|specialist)|\bsales engineer|\bpre-?sales\b|\bforward deployed|\bimplementation (?:engineer|consultant|specialist|manager)|\bvertriebsingenieur/i],
  ["network-engineer", "network engineer", "Software and IT", /\bnetwork (?:engineer|administrator|architect|analyst|specialist|operations)|\bnetzwerk/i],
  ["systems-administrator", "systems administrator", "Software and IT", /\bsystems? administrator|\bsysadmin|\bsystem-?administrator|\bsystemadmin|\b(?:linux|windows|unix) (?:administrator|engineer|admin)|\bsysteembeheer|\bit[- ]?administrator/i],
  ["database-administrator", "database administrator", "Software and IT", /\bdatabase (?:administrator|engineer|developer|architect)|\bdba\b|\bsql (?:developer|server)|\boracle (?:developer|dba)/i],
  ["systems-engineer", "systems engineer", "Engineering", /\bsystems? engineer|\bsystemingenieur|\bmbse\b/i],
  ["it-support", "IT support", "Software and IT", /\bit[- ]?(?:support|help|service|technician|specialist|spezialist|systemelektroniker|medewerker|operations|field)|\bhelp ?desk|\bservice ?desk|\bdesktop support|\b(?:technical|application|product) support|\bsupport (?:engineer|analyst)|\bfachinformatiker|\binformation technology (?:specialist|technician|support)/i],
  ["it-manager", "IT manager", "Software and IT", /\bit[- ]?(?:manager|director|leiter|projektleiter|project|business partner|consultant|berater|analyst|auditor|lead)|\bhead of (?:it|information technology)|\binformation (?:technology|systems) (?:manager|director|analyst)|\bcio\b/i],
  // Product and design
  ["product-marketing-manager", "product marketing", "Marketing", /\bproduct marketing/i],
  ["product-owner", "product owner", "Product and design", /\bproduct owner|\bproduktowner/i],
  ["product-manager", "product manager", "Product and design", /\bproduct (?:manager|management|lead|director)|\b(?:head|director|vp|vice president),? (?:of )?product\b|\bprodu[kc]tmanage|\bchef de produit/i],
  ["ux-researcher", "UX researcher", "Product and design", /\b(?:ux|user|design) research/i],
  ["product-designer", "product designer", "Product and design", /\bproduct design|\bux\b|\bui\b|\buser experience|\binteraction design|\bservice design|\bcontent design/i],
  ["graphic-designer", "graphic designer", "Product and design", /\bgraphi[ck]|\bvisual design|\bmotion design|\bmediengestalter|\bcreative (?:director|designer|lead)|\bart director|\billustrator\b|\bgrafik/i],
  // Hardware and engineering
  ["hardware-engineer", "hardware engineer", "Engineering", /\bhardware\b|\bfpga\b|\basic\b|\brtl\b|\bsoc (?:design|verification)|\bsilicon\b|\b(?:design|physical|formal) verification|\bphysical design\b|\banalog\b|\bpcb\b/i],
  ["robotics-engineer", "robotics engineer", "Engineering", /\brobotic/i],
  ["automation-engineer", "automation engineer", "Engineering", /\bautomation (?:engineer|developer|specialist|manager)|\bcontrols? engineer|\bplc\b|\bsps[- ]|\bautomatisierung|\binstrumentation/i],
  ["aerospace-engineer", "aerospace engineer", "Engineering", /\baerospace|\bavionics|\bpropulsion|\bflight (?:test|software|dynamics|controls?) |\baerodynamic|\bspacecraft|\bsatellite/i],
  ["structural-engineer", "structural engineer", "Construction and property", /\bstructural\b|\btragwerksplan/i],
  ["civil-engineer", "civil engineer", "Construction and property", /\bcivil\b|\bbauingenieur|\bgeotechnical|\bhighways?\b|\btransport(?:ation)? (?:engineer|planner)|\bwater (?:resources?|engineer)|\bwastewater|\bhydro(?:logist|geolog)/i],
  ["electrical-engineer", "electrical engineer", "Engineering", /\belectrical\b.{0,20}\b(?:engineer|design|manager|estimator)|\belectronics? engineer|\belektro(?:ingenieur|planer|konstrukteur|techniker)|\bpower (?:systems?|electronics)|\bhigh voltage\b|\bsubstation/i],
  ["mechanical-engineer", "mechanical engineer", "Engineering", /\bmechanical\b.{0,20}\b(?:engineer|design|manager|estimator)|\bmaschinenbau|\bkonstrukteur|\bwerktuigbouw|\bhvac (?:engineer|design)|\bthermal engineer/i],
  ["process-engineer", "process engineer", "Engineering", /\bprocess (?:engineer|development|safety)|\bchemical engineer|\bverfahrens(?:ingenieur|technik)|\bprozessingenieur/i],
  ["manufacturing-engineer", "manufacturing engineer", "Engineering", /\bmanufacturing (?:engineer|manager)|\bproduction (?:engineer|manager|planner|planning)|\bindustrial engineer|\bproduktions(?:leiter|ingenieur|planer)|\blean\b|\bcontinuous improvement|\boperational excellence/i],
  ["quality-engineer", "quality engineer", "Engineering", /\bquality (?:engineer|manager|specialist|assurance|control|auditor|director|lead|systems)|\bqualit[äa]ts|\bkwaliteit|\bsupplier quality/i],
  ["design-engineer", "design engineer", "Engineering", /\bdesign engineer|\bcad\b/i],
  ["project-engineer", "project engineer", "Engineering", /\bproject engineer|\bprojektingenieur|\bprojectengineer/i],
  ["maintenance-engineer", "maintenance engineer", "Engineering", /\b(?:maintenance|reliability|facilities|asset) (?:engineer|planner|manager)|\binstandhaltungs(?:leiter|ingenieur)/i],
  ["field-engineer", "field engineer", "Engineering", /\bfield (?:service |application |applications |support )?engineer|\bservice engineer|\bserviceingenieur|\bcommissioning/i],
  // Construction, property and energy
  ["quantity-surveyor", "quantity surveyor", "Construction and property", /\bquantity survey|\bestimator\b|\bcost (?:manager|engineer|consultant|estimat)|\bkalkulator/i],
  ["surveyor", "surveyor", "Construction and property", /\bsurveyor\b/i],
  ["construction-manager", "construction manager", "Construction and property", /\bconstruction (?:manager|project|director|coordinator|superintendent)|\bsite manager|\bbauleit|\bpreconstruction|\bsuperintendent\b|\bcontracts manager/i],
  ["health-and-safety", "health and safety", "Operations and supply chain", /\bhealth (?:and|&) safety|\bh&s\b|\behs\b|\bhse\b|\bsafety (?:manager|engineer|specialist|advisor|coordinator|officer)|\barbeitssicherheit/i],
  ["sustainability", "sustainability", "Construction and property", /\bsustainab|\besg\b|\benvironment(?:al)? (?:engineer|consultant|scientist|specialist|manager|planner|advisor|compliance)|\bcarbon\b|\bnachhaltigkeit|\bclimate\b|\becolog/i],
  ["renewable-energy", "renewable energy", "Construction and property", /\brenewable|\bwind (?:energy|farm|power|turbine)|\boffshore wind|\bsolar\b(?!.*install)|\bphotovolta|\bbattery (?:storage|systems?)|\benergy (?:engineer|analyst|manager|consultant|trader|storage|advisor)|\bgrid\b/i],
  ["property-manager", "property and real estate", "Construction and property", /\breal estate|\bproperty (?:manager|management|accountant|development)|\bimmobilien|\bfacilit(?:y|ies) (?:manager|management|coordinator)|\bbuilding (?:manager|surveyor)|\blease (?:administrator|manager)/i],
  ["architect", "architect", "Construction and property", /\barchite[ck]t(?:in|ural)?\b(?!.*(?:software|solution|data|cloud|security|enterprise|technical|system|network|platform|salesforce|sap|aws|azure))|\burban (?:planner|design)|\btown planner|\blandscape architect|\binterior design/i],
  // Finance
  ["investment-banking", "investment banking", "Finance and legal", /\binvestment bank|\bm&a\b|\bmergers\b|\bcapital markets|\bequity research|\bleveraged finance/i],
  ["investment-analyst", "investment", "Finance and legal", /\binvestment(?:s)? (?:analyst|associate|manager|director|consultant|specialist|professional|operations|accountant)|\bprivate equity|\bportfolio (?:manager|analyst|management)|\basset manage|\bfund (?:manager|accountant|accounting|analyst)|\bwealth manage|\bventure capital/i],
  ["quantitative-analyst", "quantitative", "Finance and legal", /\bquantitative\b|\bquant\b|\btrader\b|\btrading (?:analyst|associate|operations|systems)/i],
  ["actuary", "actuarial", "Finance and legal", /\bactuar|\baktuar/i],
  ["risk-analyst", "risk", "Finance and legal", /\brisk\b|\bcredit (?:analyst|officer|manager)|\brisikomanag|\bkreditanalyst/i],
  ["compliance", "compliance", "Finance and legal", /\bcompliance\b|\baml\b|\bkyc\b|\bfinancial crime|\banti[- ]money|\bfraud\b|\bsanctions\b|\bgeldw[äa]sche/i],
  ["tax", "tax", "Finance and legal", /\btax\b|\bsteuer(?:berater|fach|assist|referent|spezialist)|\bvat\b|\bbelasting|\btransfer pricing/i],
  ["auditor", "audit", "Finance and legal", /\baudit|\bwirtschaftspr[üu]f|\brevisor|\binterne revision/i],
  ["payroll", "payroll", "Finance and legal", /\bpayroll|\blohnbuchhalt|\bentgeltabrechn|\bsalarisadministr/i],
  ["accounts-payable", "accounts payable and receivable", "Finance and legal", /\baccounts? (?:payable|receivable|assistant|administrator)|\bcredit control|\bbilling\b|\bdebitoren|\bkreditoren|\bcollections (?:specialist|analyst|manager|associate)|\bpurchase ledger|\bsales ledger/i],
  ["financial-analyst", "financial analyst", "Finance and legal", /\bfinanc(?:e|ial) (?:planning |reporting |systems? )?(?:& analysis |and analysis )?analyst|\bfp&a\b|\bfinancial planning|\bfinanzanaly|\bpricing (?:analyst|manager)|\bfinancial model/i],
  ["financial-advisor", "financial advisor", "Finance and legal", /\bfinancial (?:advisor|adviser|planner|consultant)|\bmortgage (?:advisor|adviser|consultant|loan)|\bloan officer|\bfinanzberater|\bbank(?:kaufmann|berater)|\brelationship (?:manager|banker)|\bpersonal banker|\bkundenberater/i],
  ["finance-manager", "finance manager", "Finance and legal", /\bfinanc(?:e|ial) (?:manager|director|lead|business partner|controller|operations|associate|specialist|reporting|accountant|officer|assistant|administrator)|\bhead of finance|\bcontroller\b|\bcontrolling\b|\bcfo\b|\btreasur|\bchief financial/i],
  ["accountant", "accountant", "Finance and legal", /\baccountant|\baccounting\b|\bbookkeep|\b(?:finanz|bilanz)?buchhalt|\bcomptable|\bboekhoud|\bcontable\b/i],
  ["underwriter", "underwriting", "Finance and legal", /\bunderwrit/i],
  ["insurance-claims", "insurance claims", "Finance and legal", /\bclaims? (?:handler|adjuster|manager|specialist|examiner|analyst|adviser|advisor|representative|associate)|\bloss adjust|\bschaden(?:regul|sachbe|bearb)|\binsurance (?:broker|advisor|agent|specialist|analyst)|\bversicherungs/i],
  // Legal, policy and people
  ["paralegal", "paralegal", "Finance and legal", /\bparalegal|\blegal (?:assistant|secretary|administrator|executive|operations|intern)|\brechtsanwaltsfach|\blegal support/i],
  ["lawyer", "lawyer", "Finance and legal", /\blawyer|\battorney|\bcounsel\b|\bsolicitor|\brechtsanw|\bjurist|\bsyndikus|\blegal (?:director|manager|advisor|adviser|officer|associate)|\bvolljurist|\bbarrister|\bconveyancer/i],
  ["contracts-manager", "contracts", "Finance and legal", /\bcontracts? (?:manager|administrator|specialist|analyst|officer|negotiator)|\bvertragsmanag|\bbid (?:manager|writer|coordinator)|\bproposal (?:manager|writer|specialist)|\btender/i],
  ["policy", "policy and public affairs", "Finance and legal", /\bpolicy\b|\bpublic affairs|\bgovernment (?:affairs|relations)/i],
  ["recruiter", "recruiter", "People and administration", /\brecruit|\btalent (?:acquisition|partner|sourc|specialist|coordinator|manager)|\bsourcer\b|\bpersonalgewinn/i],
  ["learning-and-development", "learning and development", "People and administration", /\blearning (?:and|&) development|\bl&d\b|\btraining (?:manager|specialist|coordinator|consultant|and development)|\binstructional design|\blearning (?:designer|specialist|consultant|manager|experience)|\bpersonalentwickl/i],
  ["hr-manager", "human resources", "People and administration", /\bhr\b|\bhuman resources|\bpeople (?:partner|operations|manager|ops|business|advisor|director|lead|team|& culture|and culture|coordinator|experience)|\bpersonal(?:referent|leiter|sachbearb|abteilung|manag)|\bcompensation (?:and|&|analyst|manager|specialist)|\bbenefits (?:analyst|manager|specialist|administrator)|\btotal rewards|\bemployee relations|\bworkforce (?:planning|analyst|management)/i],
  // Marketing, sales and customers
  ["seo-specialist", "SEO", "Marketing", /\bseo\b/i],
  ["social-media-manager", "social media", "Marketing", /\bsocial media|\bcommunity manager|\binfluencer/i],
  ["digital-marketing", "digital marketing", "Marketing", /\b(?:digital|performance|growth|online|email|lifecycle|crm|affiliate) market|\bpaid (?:media|search|social)|\bppc\b|\bmarketing automation|\bonlinemarket|\bprogrammatic|\bmedia (?:buyer|planner)|\bcrm (?:manager|specialist|executive)/i],
  ["content-marketing", "content and copywriting", "Marketing", /\bcontent (?:writer|manager|strategist|market|creator|editor|specialist|producer|lead|executive|operations)|\bcopywrit|\btechnical (?:writer|author)|\bredakteur|\bredacteur|\beditor\b|\beditorial\b|\bjournalist|\bproofread|\btranslator|\blocali[sz]ation/i],
  ["communications", "communications and PR", "Marketing", /\bcommunications? (?:manager|specialist|officer|director|lead|coordinator|executive|associate|consultant|advisor|business partner)|\bpublic relations|\bpr (?:manager|executive|specialist|account)|\bmedia relations|\bpressesprecher|\bunternehmenskommunikation|\bcorporate communications|\binternal communications/i],
  ["event-manager", "events", "Marketing", /\bevents? (?:manager|coordinator|planner|market|producer|specialist|executive|lead)|\beventmanag|\bconference/i],
  ["brand-manager", "brand", "Marketing", /\bbrand (?:manager|market|strateg|director|lead|partnerships|design|executive|specialist)/i],
  // "Marketing" and "operations" on their own are the Directory's teams, so these two mean the manager.
  ["marketing-manager", "marketing manager", "Marketing", /\bmarketing\b.*\b(?:manager\w*|lead|director|leit\w*|responsable|head)\b|\b(?:manager|head|director|leit\w*|responsable|vp|vice president|lead)\b.*\bmarketing\b|\bcampaign manager|\bcmo\b/i],
  ["ecommerce-manager", "ecommerce", "Marketing", /\be-?commerce|\bmarketplace (?:manager|specialist)|\bmerchandis(?:ing|er) (?:manager|planner|analyst)|\bcategory manager/i],
  ["revenue-operations", "sales and revenue operations", "Sales and customers", /\brevenue operations|\brevops|\bsales (?:operations|enablement|planning|analyst|excellence|support|administrator|coordinator)|\bvertriebs(?:innendienst|assist|steuerung)|\bverkoop binnendienst|\bdeal desk/i],
  ["customer-success-manager", "customer success", "Sales and customers", /\b(?:customer|client) success|\bcustomer onboarding/i],
  ["account-executive", "account executive", "Sales and customers", /\baccount executive/i],
  ["business-development", "business development", "Sales and customers", /\bbusiness development|\bbdr\b|\bsdr\b|\bsales development|\bpartnerships?\b|\bpartner (?:manager|development|sales)|\balliances?\b|\bchannel (?:manager|sales|partner)/i],
  ["account-manager", "account manager", "Sales and customers", /\b(?:key |strategic |technical |global |enterprise )?account ?(?:manager|director|management|lead)|\bclient (?:partner|director|manager|services|relationship|advisor|service)|\bkundenbetreuer|\bkey account|\bcustomer (?:relationship|account) manager/i],
  ["sales-manager", "sales manager", "Sales and customers", /\bsales (?:manager|director|lead|leader|management)|\b(?:head|director|vp|vice president),? (?:of )?sales|\bvertriebs(?:leiter|manager)|\bverkaufsleiter|\bcommercial (?:manager|director|lead)|\bgeneral manager|\bcountry manager|\bregional (?:manager|director)/i],
  ["sales-representative", "sales", "Sales and customers", /\bsales (?:representative|rep|specialist|consultant|executive|professional|associate|agent|advisor)|\binside sales|\boutside sales|\bterritory|\bvertrieb|\bau(?:ß|ss)endienst|\bverkoop(?:adviseur|manager)|\btelesales|\bsales\b/i],
  ["customer-service", "customer service", "Sales and customers", /\bcustomer (?:service|support|care|experience|operations|relations|advisor|engagement|solutions|consultant)|\bkunden(?:service|support|dienst)|\bklant(?:en)?(?:service|contact)|\bcontact cent|\bcall cent|\bservice (?:advisor|representative|agent)/i],
  // Operations and supply chain
  ["procurement", "procurement", "Operations and supply chain", /\bprocurement|\bpurchasing|\bbuyer\b|\beink[äa]uf|\binkoper|\bsourcing\b|\bvendor manage|\bcommodity manager|\bacheteur/i],
  ["supply-chain", "supply chain", "Operations and supply chain", /\bsupply chain|\blogisti[ck]s? (?:manager|coordinator|analyst|specialist|planner|director|engineer|lead|officer)|\bdemand plan|\binventory (?:analyst|planner|manager|control)|\bmaterials? (?:planner|manager|planning)|\bdisponent|\bsupply plan|\btransport(?:ation)? (?:manager|coordinator|planner)|\bimport\b|\bfreight/i],
  // Science and health research
  ["clinical-research", "clinical research", "Science and research", /\bclinical (?:research|trial|data|operations|study|scientist|project|programmer|development)|\bcra\b|\bpharmacovigilance|\bmedical (?:affairs|writer|science liaison|advisor|information|director)|\bbiostatist|\bdrug safety/i],
  ["regulatory-affairs", "regulatory affairs", "Science and research", /\bregulatory\b/i],
  ["statistician", "statistician", "Science and research", /\bstatistic/i],
  ["economist", "economist", "Science and research", /\beconomist|\beconomic (?:analyst|consultant|development|research)/i],
  ["research-scientist", "research scientist", "Science and research", /\bresearch (?:scientist|associate|fellow|engineer|assistant|analyst|manager|director|specialist|coordinator|officer|intern|lead)|\bscientist\b|\bpostdoc|\bwissenschaftlich|\bbioinformat|\bchemist\b|\bbiologist|\bphysicist|\bresearcher\b|\bdoktorand|\bphd (?:student|position|candidate)/i],
  ["lecturer", "lecturer and professor", "Science and research", /\bprofessor|\blecturer|\bteaching fellow|\bfaculty\b/i],
  // Business and management
  ["scrum-master", "scrum master", "Projects and consulting", /\bscrum|\bagile (?:coach|delivery|project)|\bdelivery (?:manager|lead)|\brelease train/i],
  ["program-manager", "program manager", "Projects and consulting", /\bprogram(?:me)? (?:manager|director|lead|management|coordinator|officer|analyst|specialist)|\bpmo\b|\bprogrammmanag/i, "programme manager"],
  ["project-manager", "project manager", "Projects and consulting", /\bproject (?:manager|management|director|lead|coordinator|officer|controls?|administrator|planner|analyst|assistant|associate|specialist)|\bproje[kc]t(?:manage|leit|leid|koordinat|assist|referent|co[öo]rdinat)|\bchef de projet|\bproject\s*manager/i],
  ["business-analyst", "business analyst", "Projects and consulting", /\bbusiness (?:systems? |process |data )?analy(?:st|sis)|\bsystems? analyst|\bbusiness-?analist|\bprocess (?:analyst|manager|improvement)|\brequirements (?:engineer|manager|analyst)/i],
  ["change-manager", "change and transformation", "Projects and consulting", /\bchange (?:manager|management|lead|consultant|specialist)|\btransformation\b/i],
  ["strategy", "strategy", "Projects and consulting", /\bstrateg(?:y|ist|ic) ?(?:manager|analyst|associate|director|consultant|lead|&|and|planning|initiatives|operations|partner|projects)?|\bchief of staff|\bcorporate development|\bbusiness operations/i],
  ["executive-assistant", "executive assistant", "People and administration", /\bexecutive (?:assistant|administrat|secretary|support)|\bpersonal assistant|\bassisten[tz] der (?:gesch|bereich|leitung)|\bdirectiesecret|\bmanagement assist|\bteamassisten/i],
  ["office-manager", "office manager", "People and administration", /\boffice (?:manager|coordinator|lead)|\bbusiness manager|\boffice-?management|\bworkplace (?:manager|experience|coordinator)/i],
  ["administrator", "administrator", "People and administration", /\badministrat(?:or|ive|ion)\b|\bsachbearbeit|\boffice (?:assistant|clerk|administrat)|\bsekret[äa]r|\bb[üu]ro(?:kauf|kraft|assist|leit)|\bkaufm[äa]nnisch|\bdata entry|\bclerk\b|\bmedewerker (?:administratie|backoffice)|\bback[ -]?office/i],
  ["operations-manager", "operations manager", "Operations and supply chain", /\boperations? (?:manager|director|lead)\b|\b(?:manager|head|director|vp|vice president)(?:,| of| -)? (?:\w+ )?operations\b|\bcoo\b|\bbetriebsleit/i],
  ["consultant", "consultant", "Projects and consulting", /\bconsultant|\bconsulting|\bberater|\badviseur|\badvisory|\bunternehmensberat/i],
];
// The published index stores a role's place in this list, so later families only ever join at the end.
// A role keeps the groups it had and gains at most one of these when it already has two.
const narrow: Row[] = [
  ["data-entry", "data entry", "People and administration", /\bdata[- ]?(?:entry|input|capture)\b|\bdatenerfass|\bsaisie de donn/i],
  ["copywriter", "copywriter and content writer", "Marketing", /\bcopy ?writ|\bcontent (?:writer|editor)|\bweb editor/i],
  ["technical-writer", "technical writer", "Marketing", /\btechnical (?:writ|author|editor|documentation|communicat)|\bdocumentation (?:specialist|manager|engineer|writer)/i],
  ["medical-writer", "medical writer", "Science and research", /\bmedical writ|\bregulatory writ|\bscientific writ/i],
  ["video-editor", "video editor and producer", "Marketing", /\bvideo (?:edit|produc|creator|content|specialist|market|journalist)|\bvideograph|\bfilm (?:editor|producer|maker)|\bmotion graphic/i],
  ["translator", "translator", "Marketing", /\btranslat(?:ors?|ions?|ing)\b|\binterpreter|\blinguist|\blocali[sz]ation|\bübersetz|\btraduct|\bvertaler/i],
  ["bookkeeper", "bookkeeper", "Finance and legal", /\bbook-?keep/i],
  ["financial-controller", "financial controller", "Finance and legal", /\b(?:financ(?:e|ial)|group|plant|assistant|corporate|regional|divisional|deputy|business|international|site|fp&a|senior|sr\.?|accounting) controller\b|^(?:the |senior |sr\.? |jr\.? |junior )?controller\b|\bcontroller(?: \(|,| -)/i],
  ["fpa", "FP&A", "Finance and legal", /\bfp ?(?:&|and) ?a\b|\bfinancial planning (?:and|&) analysis/i],
  ["treasury", "treasury", "Finance and legal", /\btreasur/i],
  ["credit-control", "credit control and collections", "Finance and legal", /\bcredit control|\bcollections? (?:specialist|analyst|manager|associate|officer|agent|representative|supervisor)|\bdebt (?:recover|collect)|\bmahnwesen/i],
  ["fraud-and-aml", "fraud and AML", "Finance and legal", /\baml\b|\bkyc\b|\bfraud\b|\bfinancial crime|\banti[- ]money|\bsanctions\b|\bgeldw[äa]sche/i],
  ["loan-officer", "mortgage and loan officer", "Finance and legal", /\bmortgage\b|\bloan (?:officer|originat|process|advis|underwrit|specialist|servic|administrat|closer|operations)|\blending\b/i],
  ["internal-audit", "internal audit", "Finance and legal", /\binternal audit|\binterne revision/i],
  ["investor-relations", "investor relations", "Finance and legal", /\binvestor relations/i],
  ["pricing-analyst", "pricing", "Finance and legal", /\bpricing\b/i],
  ["privacy", "privacy and data protection", "Finance and legal", /\bprivacy\b|\bdata protection|\bgdpr\b|\bdatenschutz/i],
  ["estimator", "estimator", "Construction and property", /\bestimat(?:or|ing)\b|\bkalkulator/i],
  ["interior-designer", "interior designer", "Construction and property", /\binterior (?:design|architect)|\binnenarchitekt/i],
  ["urban-planner", "town and urban planner", "Construction and property", /\b(?:urban|town|city|transport(?:ation)?|regional|spatial) (?:planner|planning)|\bplanning (?:officer|policy)|\bstadtplan/i],
  ["geologist", "geologist and geoscience", "Engineering", /\bgeolog(?:ist|y)|\bhydrogeolog|\bgeoscien|\bgeophysic/i],
  ["chief-of-staff", "chief of staff", "Projects and consulting", /\bchief of staff/i],
  ["technical-program-manager", "technical program manager", "Projects and consulting", /\btechnical (?:delivery )?program(?:me)? (?:manager|lead|director)|\btpm\b/i, "technical programme manager"],
  ["medical-science-liaison", "medical science liaison", "Science and research", /\bmedical science liaison|\bmsl\b/i],
  ["biostatistician", "biostatistician", "Science and research", /\bbiostatist|\bstatistical programm/i],
  ["medical-coding", "medical billing and coding", "People and administration", /\bmedical (?:bill|cod(?:er|ing))|\b(?:inpatient|outpatient|certified|risk adjustment|facility|profee|pro-fee|hcc|hospital|clinical|physician|surgery|ed|remote) (?:medical )?coder\b|\bcoding (?:specialist|auditor|compliance|quality)|\bcoder\b.{0,12}\b(?:inpatient|outpatient|certified|profee|remote)/i],
  ["growth-marketing", "growth marketing", "Marketing", /\bgrowth (?:market|manager|lead|hack|specialist|associate|director|strateg)|\bhead of growth|\bdemand gen/i],
  ["partnerships", "partnerships", "Sales and customers", /\bpartnerships?\b|\bpartner (?:manager|development|success|market|account|sales|enable)|\balliances?\b/i],
  ["sales-development-representative", "sales development representative", "Sales and customers", /\bsdr\b|\bbdr\b|\bsales development rep|\bbusiness development rep|\bsales development (?:associate|specialist|intern|manager|lead)/i],
  ["sales-engineer", "sales engineer", "Software and IT", /\bsales engineer|\bpre-?sales|\bvertriebsingenieur/i],
  ["forward-deployed-engineer", "forward deployed engineer", "Software and IT", /\bforward[- ]deployed/i],
  ["cpp-developer", "C++ developer", "Software and IT", /c\+\+/i],
  ["javascript-developer", "JavaScript and React developer", "Software and IT", /\bjavascript|\btypescript|\bnode(?:\.?js)?\b(?= )|\breact(?:\.?js)?\b(?! native)|\bvue(?:\.?js| (?:developer|engineer))\b|\bnext\.?js/i],
  ["golang-developer", "Go developer", "Software and IT", /\bgolang\b|\bgo (?:developer|engineer|backend|software)|\((?:go|golang)\)/i],
  ["data-governance", "data governance", "Data and AI", /\bdata (?:governance|management|steward|quality|migration|catalog)/i],
  ["instructional-designer", "instructional designer", "People and administration", /\binstructional (?:design|technolog)|\blearning (?:experience )?design|\be-?learning|\bcurriculum (?:design|develop)/i],
  ["hr-business-partner", "HR business partner", "People and administration", /\bhrbp\b|\b(?:hr|human resources|people)(?: strategic)?(?: business)? partner/i],
  ["compensation-and-benefits", "compensation and benefits", "People and administration", /\bcompensation (?:and|&|analyst|manager|specialist|partner|director|consultant)|\bbenefits (?:manager|analyst|specialist|administrator|coordinator|director|consultant)|\btotal rewards?|\breward (?:manager|analyst|specialist|partner|advisor|lead)/i],
  ["fundraising", "fundraising and grants", "Marketing", /\bfundrais|\bgrants? (?:writer|manager|officer|specialist|administrator|coordinator|accountant)|\bphilanthrop|\b(?:major|planned) giving|\bmajor gifts|\bdonor /i],
  ["buyer", "buyer", "Operations and supply chain", /\bbuyer\b|\beink[äa]ufer|\binkoper|\bacheteu/i],
  ["demand-planner", "supply and demand planner", "Operations and supply chain", /\b(?:demand|supply|materials?|production|inventory|merchandise|replenishment|capacity) (?:&|and)? ?(?:\w+ )?plann(?:er|ing)/i],
  ["general-manager", "general manager", "Operations and supply chain", /\bgeneral manager|\bgesch[äa]ftsf[üu]hrer|\bcountry manager|\bdirecteur\S* général/i],
  ["librarian", "librarian and archivist", "Science and research", /\blibrarian|\barchivist|\bbibliothe(?:k|c)ar/i],
];
// Broader than the ones above, for titles that match nothing closer.
const broad: Row[] = [
  ["test-engineer", "test engineer", "Engineering", /\btest(?:ing)? (?:and \w+ |& \w+ |automation |systems? |development |equipment )?engineer|\b(?:validation|verification) (?:and \w+ |& \w+ )?(?:engineer|specialist|lead|manager)|\btestingenieur|\bv&v\b/i],
  ["product-engineer", "product engineer", "Engineering", /\bproduct (?:development |support |application |sustaining )?engineer/i],
  ["integration-engineer", "integration engineer", "Software and IT", /\bintegrations? (?:engineer|developer|specialist|architect|analyst|lead|manager)/i],
  ["support-specialist", "support specialist and engineer", "Sales and customers", /\bsupport (?:specialist|coordinator|analyst|associate|representative|engineer|agent|lead|manager|consultant|officer)/i],
  ["operations-coordinator", "operations specialist and coordinator", "Operations and supply chain", /\boperations? (?:specialist|coordinator|associate|analyst|supervisor|officer|assistant|administrator|executive|engineer|support|intern)/i],
  ["commercial-manager", "commercial manager", "Sales and customers", /\bcommercial (?:manager|director|lead|analyst|executive|officer|finance|operations|excellence|specialist)|\bhead of commercial|\bchief commercial/i],
  ["area-manager", "area and branch manager", "Operations and supply chain", /\b(?:branch|area|district|regional|cluster) manager/i],
  ["marketing-coordinator", "marketing executive and coordinator", "Marketing", /\bmarketing (?:executive|coordinator|assistant|associate|specialist|officer|intern\w*|analyst|administrator)|\bjunior marketing|\bmarketing\b.{0,20}\b(?:intern|werkstudent\w*|praktik\w*)\b/i],
];
// Fields and platforms people also search by. They sit beside the role, so a project manager at a data centre is both.
const fields: Row[] = [
  ["bim", "BIM", "Construction and property", /\bbim\b|\brevit\b|\bvdc\b/i],
  ["gis", "GIS", "Data and AI", /\bgis\b|\bgeospatial|\bcartograph|\bgeoinformat/i],
  ["nuclear", "nuclear", "Engineering", /\bnuclear\b(?! (?:medicine|med\b|pharm))|\breactor (?:engineer|operat|physic|design)/i],
  ["data-center", "data center", "Engineering", /\bdata[- ]?cent(?:er|re)s?\b/i, "data centre"],
  ["blockchain", "crypto and web3", "Software and IT", /\bblockchain|\bcrypto(?:currenc\w*)?\b|\bweb ?3\b|\bsolidity|\bsmart contract|\bdefi\b/i],
  ["servicenow", "ServiceNow", "Software and IT", /\bservice ?now\b/i],
  ["erp", "ERP", "Software and IT", /\berp\b|\bnetsuite|\bdynamics (?:365|ax|nav)|\bd365\b|\boracle (?:erp|fusion|cloud|ebs|hcm|financials|apps|applications)|\bworkday\b(?! studio)/i],
];
const first = table.length;
table.push(...narrow, ...broad, ...fields);
export const families: readonly Family[] = table.map(([slug, name, group, , british]) => ({ slug, name, group, ...(british ? { british } : {}) }));
/** The kinds of role that are technology work at any employer. The site opens on them, so pages and notices name them first. */
export const TECH_GROUPS: ReadonlySet<string> = new Set(["Software and IT", "Data and AI", "Product and design"]);
/** The role as people in this country write it. */
export const roleName = (family: number, code?: string) => (code === "GB" || code === "IE" ? families[family].british : undefined) ?? families[family].name;
export const familyBySlug = new Map(families.map((f, i) => [f.slug, i]));

// Hands-on, clinical, classroom, shop and vehicle work. The product covers professional roles, and
// the wider index reads employers of every kind, so these titles are left out by name.
const handsOn: RegExp[] = [
  /\b(?:nurs(?:e|ing)|rn|lpn|lvn|cna|crna|aprn|midwi(?:fe|ves)|physicians?|surgeons?|surgical|dentists?|dental|hygienist|orthodont|pharmacists?|pharmacy|therapists?|therapy|counsel(?:or|lor|ing)|psychiatr\w*|psycholog\w*|psychotherap\w*|radiolog\w*|radiograph\w*|sonograph\w*|technologists?|phlebotom\w*|paramedics?|emt|caregivers?|carers?|care (?:manager|coordinator|worker|navigator)|patient|bedside|hospitalist|anesthe\w*|audiolog\w*|optomet\w*|optician|dietiti?an|nutritionist|veterinar\w*|vet tech|social worker|case (?:manager|worker)|behaviou?r\w* (?:health|technician|analyst|specialist)|medical (?:assistant|receptionist|coder|biller|coding|technician|laboratory)|clinical (?:nurse|supervisor|psycholog|assistant|specialist|liaison|instructor|pharmac|coordinator|manager)|home health|hospice|pflege\w*|[äa]rzt\w*|arzt|therapeut\w*|erzieher\w*|sozialp[äa]dagog\w*|sozialarbeit\w*|heilp[äa]dagog\w*|mfa|zfa|physiotherap\w*|ergotherap\w*|logop[äa]d\w*|verple(?:eg|gend)\w*|zorg\w*|begeleider)\b/i,
  /\b(?:teachers?|teaching assistant|tutors?|nanny|nursery|early years|child ?care|preschool|kindergarten|paraprofessional|classroom|school (?:bus|counselor|psychologist)|substitute|principal,? (?:elementary|middle|high)|coach(?:es)?(?!.*agile)|lifeguard|camp counselor|lehrer\w*|lehrkraft|leraar|docent|pedagogisch)\b/i,
  /\b(?:chef|cook|baker|barista|bartender|server|waiter|waitress|host(?:ess)?|busser|dishwasher|kitchen|culinary|restaurant|food (?:service|prep|runner|safety tech)|catering|banquet|crew (?:member|leader)|team member|shift (?:lead|leader|manager|supervisor)|cashier|stock(?:er|ing)|store (?:manager|associate|lead|leader|supervisor|director|clerk)|retail|sales (?:floor|assistant|associate)|shop|beauty advisor|stylist|esthetician|cosmetolog\w*|barber|massage|spa|deli|butcher|meat|produce|grocery|key ?holder|koch|k[öo]chin|kellner|k[üu]chen\w*|verk[äa]ufer\w*|filial\w*|kassierer|winkel\w*|servicekraft|hotel(?:fach\w*)?|rezeption\w*|front office|front desk|guest (?:service|services|experience)|concierge|bell(?:man|hop)|room attendant|housekeep\w*|laundry|janitor\w*|custodian|cleaner|cleaning|reinigung\w*|schoonmaak\w*|groundskeep\w*|landscap(?:er|ing)|grounds)\b/i,
  /\b(?:driver|cdl|truck|courier|dispatcher|dispatch|forklift|warehouse|loader|unloader|picker|packer|packag(?:ing|er) (?:operator|associate|technician)|material handler|shipping|receiving|order (?:filler|selector)|fulfil+ment|lager\w*|staplerfahrer|fahrer|kraftfahrer|chauffeur|magazijn\w*|orderpicker|heftruck|baggage|ramp agent|flight attendant|pilot|deckhand|conductor)\b/i,
  /\b(?:technicians?|techniker|mechatroniker|monteur\w*|mechanic|mechaniker|installer|installateur|electrician|elektriker|elektroniker|plumber|pipefitter|welder|schwei(?:ß|ss)er|carpenter|tischler|painter|maler|roofer|mason|millwright|machinist|cnc|zerspan\w*|fabricator|assembler|operator|operative|operatives|maschinen(?:bediener|f[üu]hrer)|anlagen(?:f[üu]hrer|mechaniker)|industriemechaniker|laborer|labourer|foreman|crew|apprentice|azubi|ausbildung|auszubildende\w*|lineman|lineworker|meter reader|utility worker|maintenance (?:worker|associate|supervisor|person|tech)|handyman|fitter|rigger|scaffold\w*|production (?:associate|worker|supervisor|team|operator|lead)|line lead|schlosser|produktionsmitarbeiter\w*|produktionshelfer\w*|productiemedewerker|hauswart|hausmeister|gärtner\w*|helfer\w*|facharbeiter\w*|monteurs?)\b/i,
  // Store, hotel, care and depot floors, by the names large chains use.
  /\b(?:parts? sales manager|route (?:service|sales)|customer assistant|sales ambassador|h&m (?:sales advisor|department)|store customer|(?:fuel cent(?:er|re)|courtesy|night|drug\/gm|gm\/hbc|head|scan|file maintenance) (?:lead )?(?:clerk|manager)|clerk scan|(?:produce|dairy|seafood|bakery|liquor|frozen food|floral|fresh cut|drive ?up ?(?:and|&) ?go) (?:lead |department )?(?:clerk|manager|supervisor|lead|designer)|front end (?:entry level|manager|supervisor|clerk|associate)|at your service cent(?:er|re)|gift registry|merchandising support|counter (?:sales|manager)|asset protection (?:partner|officer|associate|security|& safety)|stock support|night audit(?:or)?|guest (?:environment|arrival)|airside experience|residen(?:t|tial) (?:assistant|advis[eo]r)(?! property)|(?:healthcare|medication|activit(?:y|ies)|maintenance|special education) assistant|general assistant(?! manager)|unit (?:clerk|secretary)|health unit coordinator|assistante? de vie|manufacturing associate|cultivation associate|dock ?worker|rental (?:sales|service) agent|instant return|(?:day|lead|night|sales) porter|attendant)\b|\b(?:store|str mgmt|mdse|hardlines|liqr|floral|dairy|bakery|seafood|frozen food|apparel|jewelry|e-commerce|fuel cent(?:er|re)|customer svc|sanitation|display) ?\/ ?(?:[\w-]+ ){0,3}(?:clerk|lead(?:er)?|receiver|manager|supervisor|assistant|specialist|auditor)\b|\bfront end ?\/ ?(?:courtesy|asst|lead|dep(?:artmen)?t|utility|self)\b/i,
  // Stables, sales floors, loading docks, hotels and summer camps.
  /\b(?:kennels?|(?:garden & )?barn (?:assistant|hand|manager|lead|staff)|equine (?:barn|assistant|specialist|manager|care)|stable (?:hand|manager|assistant)|animal care (?:associate|assistant|attendant|specialist|lead|coordinator)|zone lead(?:er)?|optical (?:associate|assistant|manager|supervisor)|(?:plant|parts) associate|(?:yard|dock) (?:coordinator|supervisor|manager|lead)|individual needs|selling (?:team )?lead(?:er)?|warenverr[äa]umung|(?:fitness|floor|dining room|house) manager|front of house|food (?:and|&) beverage (?:supervisor|assistant|associate|attendant|specialist|lead|coordinator)|supervisor,? food (?:and|&) beverage|camp (?:manager|assistant|leader))\b/i,
  /\b(?:security (?:officer|guard|agent)|armed|unarmed|guard|police|deputy|sheriff|firefighter|corrections?|correctional|detention|probation|parole|trooper|crossing|911|sicherheitsmitarbeiter\w*|beveilig\w*|soldier|national guard)\b/i,
  /\b(?:volunteer|ehrenamt\w*|minijob|aushilfe|aushilfs\w*|seasonal|per diem|prn|on[- ]call|casual|temporary (?:worker|associate)|general application|talent (?:pool|community|network)|initiativ\w*|open application|spontan\w*|future opportunit|evergreen|expression of interest|test (?:job|posting|requisition)|do not apply|internal (?:hire|applicants?|candidates?|posting|only)|proactive|blindbewerbung)\b/i,
];
// Technical and office uses of the words above.
const spared = /\b(?:it|software|network|computer|systems?|data|help ?desk|service ?desk|desktop|audio ?visual|bim|cad)\b.{0,24}\b(?:technician|techniker|operator)\b|\b(?:sql|web|application|linux|windows) server\b|\bserver (?:engineer|administrator|side)|\bretail (?:media|banking|analytics|strategy|data|technology)|\bfront office (?:developer|engineer|quant)|\b(?:shipping|warehouse|retail|restaurant|patient|clinical|pharmacy|nursing|dental|driver|dispatch|fulfil+ment|grocery|hotel|kitchen|guest)\b.{0,40}\b(?:software|product manager|data scien|data engineer|developer|solutions architect)|\b(?:software|product manager|data scien|data engineer|developer|product designer)\b.{0,48}\b(?:warehouse|retail|restaurant|patient|clinical|pharmacy|driver|dispatch|fulfil+ment|grocery|hotel|kitchen|guest|technician|operator)\b|\bpilot (?:program|project)|\bproduce content\b|\btechnical (?:operator|coach)|\bmerchant\b|\bcatering sales|\bhost (?:success|experience)|\bshop(?:ify|per)/i;
// The rest of Europe, matched without accents. First hands-on work, then the words that mark a
// professional title. A title with neither is uncertain and stays out.
const plainer = (title: string) => title.replace(/ß/g, "ss").replace(/[øö]/g, "o").replace(/æ/g, "ae").replace(/ł/g, "l").replace(/đ/g, "d").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[’´`]/g, "'");
const manual = new RegExp(String.raw`\b(?:` + [
  // French
  "serveu\\w*", "cuisin\\w*", "commis", "patissi\\w*", "boulang\\w*", "boucher\\w*", "vendeu\\w*", "caissi\\w*", "conduct(?:eur|rice)\\w*(?! de travaux)", "chauffeur\\w*", "cariste\\w*", "agente? (?:de|d'|technique|polyvalent|logistique)", "infirmi\\w*", "aide[- ](?:soignant|a domicile|menag|medico|cuisin)\\w*", "auxiliaire\\w*", "medecin\\w*", "orthophonist\\w*", "kinesi\\w*", "psycho\\w*", "educat(?:eur|rice)\\w*", "menuisi\\w*", "electricien\\w*", "plombi\\w*", "chauffagist\\w*", "macon\\w*", "pose(?:ur|use)\\w*", "soudeu\\w*", "operat(?:eur|rice)\\w*", "preparat(?:eur|rice)\\w*", "magasini\\w*", "hote(?:sse)?s?", "boutique", "magasin", "rayon", "manutention\\w*", "esthetic\\w*", "coiffeu\\w*", "enseignant\\w*", "professeur\\w*", "animat(?:eur|rice)\\w*", "mecanicien\\w*", "peintre", "couvreu\\w*", "jardini\\w*", "pharmaci\\w*", "dentaire", "dentiste", "sage[- ]femme", "ambulanci\\w*", "gardien\\w*", "livreu\\w*", "femme de chambre", "plongeu\\w*", "barm(?:an|aid)", "sommeli\\w*", "chef\\w* de (?:partie|cuisine|rang|quai|rayon|equipe)", "promoteur\\w* des ventes", "recruteur de donateurs", "sous[- ]traitant", "monteu\\w*", "ajusteu\\w*", "tourneu\\w*", "usineu\\w*", "chaudronni\\w*", "terrassi\\w*", "sterilisation", "brancardi\\w*", "veilleu\\w*", "crepier\\w*", "receptionniste\\w*",
  // Swedish, Norwegian, Danish
  "\\w*skotersk\\w*", "\\w*lakare\\w*", "\\w*larare\\w*", "\\w*pedagog\\w*", "\\w*stadare\\w*", "kock\\w*", "servit\\w*", "\\w*montor\\w*", "snickare", "malare", "\\w*elektriker\\w*", "maskin(?:operator|forare|ist)\\w*", "\\w*operator\\w*", "lager\\w*", "truckforare", "\\w*chauffor\\w*", "\\w*forare", "\\w*vakt(?:are|er)?", "personlig assistent", "\\w*bitrade\\w*", "\\w*terapeut\\w*", "psykolog\\w*", "kurator\\w*", "butik\\w*", "restaurang\\w*", "tradgard\\w*", "souschef\\w*", "koks\\w*", "\\w*pleier\\w*", "\\w*plejer\\w*", "\\w*laerer\\w*", "\\w*laege\\w*", "lege", "helsefag\\w*", "\\w*paedagog\\w*", "kok", "kokk\\w*", "renhold\\w*", "rengoring\\w*", "selger\\w*", "saelger\\w*", "sjafor\\w*", "(?:produksjons|produktions|lager|butikk?s?|kjokken|kokken|service)medar\\w*", "tomrer\\w*", "murer\\w*", "barnehage\\w*", "forskol\\w*", "fritids\\w*", "personal(?: sokes)?", "produktionspersonal", "klinikassistent\\w*", "vikar\\w*",
  // Finnish
  "\\w*hoitaja\\w*", "\\w*laakari\\w*", "\\w*opettaja\\w*", "\\w*kokki\\w*", "tarjoilija\\w*", "\\w*siivoo\\w*", "\\w*myyja\\w*", "\\w*kuljettaja\\w*", "varasto\\w*", "\\w*asentaja\\w*", "hitsaaja\\w*", "myymala\\w*", "ravintola\\w*", "keittio\\w*", "\\w*tyontekija\\w*",
  // Italian
  "addett\\w*", "camerier\\w*", "cuoc\\w*", "aiuto", "operai\\w*", "autist\\w*", "infermier\\w*", "oss", "commess\\w*", "magazzin\\w*", "saldat\\w*", "elettricist\\w*", "idraulic\\w*", "manutentor\\w*", "centralinist\\w*", "cassier\\w*", "barist\\w*", "pizzaiol\\w*", "hostess", "responsabile di (?:sala|negozio|punto vendita|reparto)", "capo[ /]?a? squadra", "medic[oai]", "farmacist\\w*", "fisioterapist\\w*", "insegnant\\w*", "docente", "crew",
  // Spanish and Portuguese
  "operari\\w*", "carretiller\\w*", "mozo", "almacen\\w*", "camarer\\w*", "cociner\\w*", "conductor\\w*", "enfermer\\w*", "auxiliar\\w*", "dependient\\w*", "cajer\\w*", "repartidor\\w*", "limpi\\w*", "soldador\\w*", "electricista\\w*", "fontaner\\w*", "peon\\w*", "vigilante\\w*", "gerocultor\\w*", "fisioterapeut\\w*", "profesor\\w*", "maestr\\w*", "monitor\\w*", "recepcionist\\w*", "motorist\\w*", "cozinh\\w*", "operador\\w*", "jef[ea] de (?:cocina|sala|tienda|almacen|partida)", "tienda", "loja", "armazem", "manitas", "ayudante",
  // Polish, Czech, Baltic, Hungarian, Romanian
  "magazynier\\w*", "kierowc\\w*", "sprzedaw\\w*", "kasjer\\w*", "monter\\w*", "kucharz\\w*", "pracownik\\w*", "pielegniar\\w*", "lekarz\\w*", "skladnik\\w*", "ridic\\w*", "prodava\\w*", "kuchar\\w*", "delnik\\w*", "pardavej\\w*", "kasinink\\w*", "mesinink\\w*", "darbinink\\w*", "vairuotoj\\w*", "operatori\\w*", "pardevej\\w*", "strādniek\\w*", "sofer\\w*", "vanzator\\w*", "bucatar\\w*", "muncitor\\w*",
  // German and Dutch shops, meals and trades that a compound hides
  "megastore", "\\w*meister(?:in)?", "\\w*gastronom\\w*", "\\w*fachangestellt\\w*", "gestalter\\w* .{0,14}visuell\\w*", "\\w*markt(?:leiter|leitung)\\w*", "\\w*verkauf(?:er)?s?(?:leiter\\w* filial|kraft|hilfe)\\w*", "bediening", "keuken\\w*", "\\w*chauffeur\\w*",
].join("|") + String.raw`)\b`, "i");
const skilled = new RegExp(String.raw`\b(?:` + [
  // German and Dutch, inside compounds too
  "\\w*ingenieur\\w*", "\\w*leiter(?:in|innen)?", "\\w*leitung", "\\w*manager\\w*", "\\w*management", "\\w*entwickler\\w*", "\\w*berater\\w*", "\\w*planer\\w*", "\\w*ar[ck]hitek?[ck]t\\w*", "\\w*referent\\w*", "\\w*[ck]oordinator\\w*", "\\w*sachbearbeit\\w*", "\\w*spe[zc]ialist\\w*", "\\w*controller\\w*", "\\w*buchhalt\\w*", "\\w*jurist\\w*", "\\w*redakteur\\w*", "\\w*analyst\\w*", "\\w*assistenz\\w*", "wissenschaftl\\w*", "\\w*konstrukteur\\w*", "\\w*kauf(?:mann|frau|leute)\\w*", "duales studium", "\\w*volontar\\w*", "bachelor\\w*", "master\\w*", "promotion\\w*", "doktorand\\w*", "\\w*adviseur\\w*", "\\w*ontwikkelaar\\w*", "\\w*leider", "\\w*beheerder\\w*", "\\w*planner\\w*", "\\w*analist\\w*", "\\w*consultant\\w*", "werkvoorbereider\\w*", "calculator\\w*", "boekhoud\\w*", "\\w*engineer\\w*", "\\w*inkoper\\w*", "\\w*einkaufer\\w*", "\\w*onderzoeker\\w*", "\\w*developer\\w*", "\\w*designer\\w*",
  // French
  "developpeu\\w*", "chef\\S* (?:de |d')(?:projet|produit|programme|marche|mission|groupe|service|departement|publicite|affaire)\\w*", "responsable\\w*", "direct(?:eur|rice)\\w*", "charge\\S* (?:de |d'|des |du )", "analyste\\w*", "gestionnaire\\w*", "assistant\\w*", "comptable\\w*", "controleu\\w* de gestion", "juriste\\w*", "avocat\\w*", "acheteu\\w*", "redact(?:eur|rice)\\w*", "concept(?:eur|rice)\\w*", "chercheu\\w*", "doctorant\\w*", "stagiaire\\w*", "alternan\\w*", "conduct(?:eur|rice)\\w* de travaux", "technico[- ]commercial\\w*", "auditeu\\w*", "economiste\\w*", "coordinat(?:eur|rice)\\w*", "planificat(?:eur|rice)\\w*", "dessinat(?:eur|rice)\\w*", "projeteu\\w*", "specialiste\\w*", "automaticien\\w*", "technicien\\w* (?:\\w+ )?(?:systeme|reseau|informatique|support)\\w*",
  // Nordic
  "\\w*ingenj?or\\w*", "\\w*utveckl(?:are|ing)\\w*", "\\w*u[dt]vikl(?:er|ing)\\w*", "\\w*ledare", "\\w*leder", "\\w*chef", "\\w*sjef", "\\w*[ck]onsul(?:t|ent)\\w*", "\\w*analytiker\\w*", "\\w*e?konom\\w*", "handlaggare", "samordnare", "\\w*strateg\\w*", "utredare", "planerare", "\\w*konstruktor\\w*", "\\w*projektor\\w*", "redovisning\\w*", "revisor\\w*", "forskare", "\\w*forsker\\w*", "kommunikat\\w*", "\\w*radgiver\\w*", "sa[kg]sbehandler\\w*", "\\w*kunnig\\w*",
  // Finnish
  "\\w*insinoor\\w*", "\\w*kehitta\\w*", "\\w*paallik\\w*", "\\w*asiantuntij\\w*", "\\w*suunnittelij\\w*", "\\w*johtaj\\w*", "\\w*harjoittelij\\w*", "\\w*konsultt\\w*", "\\w*analyyti\\w*", "\\w*valvoj\\w*", "\\w*arkkitehti\\w*", "\\w*koordinaattor\\w*",
  // Italian, Spanish, Portuguese
  "ingegner\\w*", "sviluppator\\w*", "responsabil\\w*", "impiegat\\w*", "consulent\\w*", "diret(?:t)?or\\w*", "progettist\\w*", "stagist\\w*", "tirocini\\w*", "contabil\\w*", "archit[et]+\\w*", "ingenier\\w*", "desarrollador\\w*", "programador\\w*", "jef[ea] de \\w+", "consultor\\w*", "analista\\w*", "director\\w*", "gestor\\w*", "administrativ\\w*", "becari\\w*", "practicas", "arquitec?t\\w*", "contable\\w*", "abogad\\w*", "tecnic[oa]\\S* (?:de |en )?(?:marketing|rrhh|recursos|calidad|compras|seleccion|proyectos|datos|sistemas|prevencion|soporte|licitaciones)", "investigador\\w*", "coord[ei]nador\\w*", "delinea\\w*", "engenheir\\w*", "desenvolved\\w*", "estagi\\w*", "responsavel",
  // Central and eastern Europe
  "inzynier\\w*", "programist\\w*", "kierownik\\w*", "specjalist\\w*", "analityk\\w*", "me[nd]+zer\\w*", "ksiegow\\w*", "projektant\\w*", "dyrektor\\w*", "konsultant\\w*", "stazyst\\w*", "inzen\\w*", "vyvojar\\w*", "manazer\\w*", "vedouci\\w*", "konzultant\\w*", "analytik\\w*", "ucetni", "reditel\\w*", "vadov\\w*", "vaditaj\\w*", "projektijuht\\w*", "insener\\w*", "arendaja\\w*", "mernok\\w*", "fejleszto\\w*", "vezeto\\w*", "szakerto\\w*", "elemzo\\w*", "menedzser\\w*", "gyakornok\\w*", "konyvelo\\w*", "inginer\\w*", "dezvoltator\\w*", "programator\\w*",
].join("|") + String.raw`)(?![a-z])`, "i");
/** The same families in the other languages employers advertise in, matched without accents. */
const abroad: [slug: string, match: RegExp][] = [
  ["software-engineer", /\bdeveloppeu|\bingenieur\S* .{0,24}\b(?:logiciel|developpement)|\b(?:programvaru|mjukvaru|system|embedded)\w*utveckl|\b(?:program\w*|system)u[dt]vikler|\bsviluppator|\bdesarrollador|\bprogramador|\bdesenvolvedor|\bohjelmisto\w*(?:kehitta|suunnittelij)|\bprogramista|\bvyvojar|\bfejleszto|\bprogramator/i],
  ["project-manager", /\bchef\S* de projet|\bjef[ea] de proyecto|\b(?:projekt|prosjekt)led(?:are|er)|\bprojekti?paallik|\bprojektleit|\bprojectleider|\bcapo progetto|\bkierownik projekt|\bprojektijuht|\bprojekto vadov/i],
  ["account-manager", /\bcharge\S* (?:de clientele|d'affaires)|\bingenieur\S* d'affaires|\bkundansvarig/i],
  ["sales-manager", /\bresponsable (?:commercial|des ventes)|\bdirect(?:eur|rice) commercial|\bjef[ea] de ventas|\bforsaljningschef|\bsalg(?:ssjef|schef)|\bresponsabile (?:commerciale|vendite)|\bmyyntipaallik/i],
  ["business-development", /\bcharge\S* de developpement|\btechnico[- ]commercial|\bingenieur\S* commercial/i],
  ["marketing-manager", /\b(?:responsable|direct(?:eur|rice)|charge\S* de) (?:du )?(?:marketing|communication marketing)|\bmarknads(?:chef|ansvarig)|\bmarkkinointipaallik/i],
  ["accountant", /\bcomptable|\bcontable|\bredovisningsekonom|\bregnska[bp]|\bkirjanpitaj|\bksiegow|\bcontabil|\bkonyvelo|\bucetni|\bbuchhalt|\bboekhoud/i],
  ["finance-manager", /\bdirect(?:eur|rice) (?:administratif et )?financier|\bresponsable financier|\bekonomichef|\bokonomi(?:sjef|chef)|\btalouspaallik/i],
  ["hr-manager", /\b(?:ressources humaines|recursos humanos|risorse umane|rh|rrhh)\b|\bpersonal(?:referent|leiter|sachbearbeit)|\bhenkilosto/i],
  ["recruiter", /\bcharge\S* (?:de|du) recrutement|\brekryter/i],
  ["lawyer", /\bjuriste?\b|\bavocat|\babogad|\bavvocat|\blakimies/i],
  ["procurement", /\bacheteu|\bcomprador|\beinkaufer|\binkoper|\binkopare|\bresponsable (?:des )?achats/i],
  ["quality-engineer", /\b(?:ingenieur|responsable|charge)\S* .{0,14}qualite|\bkvalitetsingen|\bingenier\S* de calidad|\bqualitatsingenieur|\bqualitatsmanag/i],
  ["electrical-engineer", /\bingenieur\S* .{0,20}electr(?:i|o)|\bingenier\S* electric|\belkonstruktor|\belingenj|\bsahko\w*(?:insinoor|suunnittelij)|\belektroingenieur|\belektroplan/i],
  ["mechanical-engineer", /\bingenieur\S* .{0,24}mecani|\bingenier\S* mecanic|\bmekanikkonstruktor|\bkonstruktor\b|\bprogettista meccanic|\bkonstruktionsingenieur/i],
  ["automation-engineer", /\bautomaticien|\bingenieur\S* .{0,14}automati|\bautomationsingen|\bautomaatio\w*(?:insinoor|suunnittelij)|\bautomatiseringsing/i],
  ["civil-engineer", /\bgenie civil|\bingenier\S* (?:de )?(?:caminos|civil)|\bingegner\S* civil|\bconduct(?:eur|rice)\S* de travaux|\bprojekt(?:or|eringsing)\w*|\bgeotekni|\bplanungsingenieur|\bbauleit/i],
  ["maintenance-engineer", /\bingenieur\S* .{0,12}maintenance|\bresponsable (?:de )?maintenance/i],
  ["process-engineer", /\bingenieur\S* .{0,10}(?:procedes|process)|\bprocessingen|\bprosessi\w*insinoor|\bverfahrensingenieur|\bprozessingenieur/i],
  ["systems-engineer", /\bingenieur\S* .{0,10}systemes?\b|\bsystemingen/i],
  ["it-support", /\btechnicien\S* .{0,24}(?:informatique|support|reseau)|\bit[- ]?tekniker/i],
  ["architect", /\barchitecte\b(?!.*(?:logiciel|solution|systeme|cloud|data|si\b))|\barquitect[oa]\b(?!.*(?:software|soluciones|datos))/i],
  ["consultant", /\bkonsult\b|\bkonsulent|\bconsulent[ei]\b|\bconsultor/i],
];
const abroadAt = abroad.map(([slug, match]) => [table.findIndex(([s]) => s === slug), match] as const);

/** True for the kind of role the index covers. Uncertain titles are left out. */
export function indexable(title: string) {
  // "Chef de projet" is a project manager. Every other chef on its own cooks.
  const read = title.replace(/\bchef\S*\s+(?:de\s+|d['’]\s?)(?=projet|produit|programme|march|mission|groupe|service|d[ée]partement|publicit|affaire)/gi, "manager ");
  return professionalRole(title) && (spared.test(title) || !handsOn.some((re) => re.test(read))) && !manual.test(plainer(title.toLowerCase()));
}

const general = /\b(?:manager|director|analyst|engineer(?:in)?|ingenieur|developer|specialist|spezialist|coordinator|officer|adviso?er|advisor|associate|lead|leiter|head|partner|president|expert|planner|supervisor|administrator|assistant|referent|architect|designer|scientist|executive|researcher|intern|internship|praktikant\w*|praktikum|werkstudent\w*|working student|trainee|graduate|stagiair\w*|stage|student|chief|owner|producer|writer|strategist|counsel|clerk|representative|teamlead\w*|manage?r|medewerker|mitarbeiter\w*|kaufmann|kauffrau)\b/i;
const seen = new Map<string, number[] | null>();
/** Up to two families from the first list, most specific first, then a later one. An empty list is a professional role without a family of
 *  its own. Null leaves the role out of the index. */
export function classify(title: string): number[] | null {
  const key = title.toLowerCase().replace(/\s+/g, " ").trim();
  let found = seen.get(key);
  if (found !== undefined) return found;
  found = null;
  if (indexable(key)) {
    const hits: number[] = [], plain = plainer(key);
    for (let i = 0; i < first && hits.length < 2; i++) if (table[i][3].test(key)) hits.push(i);
    for (const [i, match] of abroadAt) if (hits.length < 2 && !hits.includes(i) && match.test(plain)) hits.push(i);
    for (let i = first; i < table.length && hits.length < 3; i++) if (table[i][3].test(key)) hits.push(i);
    if (hits.length || general.test(key) || skilled.test(plain)) found = hits;
  }
  if (seen.size > 400_000) seen.clear();
  seen.set(key, found);
  return found;
}

const product = new Set(["product-manager", "product-owner"]), technical = new Set(["Software and IT", "Data and AI", "Engineering"]);
/** The Directory's five teams, from the family a title belongs to, or its plain words. */
export function titleTeam(title: string, found: number[] | null) {
  const f = found?.length ? families[found[0]] : undefined;
  if (!f) return /\bmarket(?:ing|eer)/i.test(title) ? "Marketing" : /\bdesign(?:er)?\b/i.test(title) ? "Design" : /engineer|developer|ingenieur|ingénieur|entwickler/i.test(title) ? "Engineering" : "Operations";
  if (f.group === "Product and design") return product.has(f.slug) ? "Product" : "Design";
  return technical.has(f.group) || f.slug === "civil-engineer" || f.slug === "structural-engineer" ? "Engineering" : f.group === "Marketing" ? "Marketing" : "Operations";
}

/** Early career level, from the employer's own title only. */
export const levels = ["", "internship", "working student", "graduate"] as const;
export function level(title: string) {
  if (/\b(?:werkstudent\w*|working student|studentische\w*|werkstudium|bijbaan)\b/i.test(title)) return 2;
  // A JavaScript word boundary also matches inside “Coopérative”.
  if (/\b(?:intern(?:ship)?s?|praktik\w*|stagiair\w*|afstudeer\w*|co-?op(?![\p{L}\p{M}])|summer (?:analyst|associate)|industrial placement|placement (?:student|year)|year in industry|stage)\b/iu.test(title) &&
      !/\bintern(?:al|ational|e)\b/i.test(title.replace(/\binterns?\b|\binternships?\b/gi, ""))) return 1;
  if (/\b(?:graduate (?:scheme|programme|program|trainee|analyst|engineer|consultant|developer|role|opportunit\w*|designer|scientist|accountant|surveyor)|trainee|traineeship|new grad(?:uate)?s?|early careers?|campus|berufseinsteiger\w*|absolvent\w*|entry[ -]level|starter|junior)\b/i.test(title) ||
      /^graduate\b/i.test(title)) return 3;
  return 0;
}
export const senior = (title: string) => /\b(?:senior|sr|staff|principal|lead|head of|director|vp|vice president|chief)\b/i.test(title);
