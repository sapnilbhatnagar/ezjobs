// Job titles that are technology work at any employer. The database keeps the same patterns in ezjobs.tech_title(), so both
// stay within the syntax JavaScript and PostgreSQL share. Only the word boundary differs, "\b" here and "\y" there.
const role = "(?:engineer\\w*|ing[eé]nieur\\w*|develop\\w*|architects?|analysts?|consultants?|specialists?|administrators?|admin|managers?|leads?|director|head|officer|technicians?|scientists?|research\\w*|intern\\w*|associate|expert)";
const TECH = [
  // Software, in the languages employers write titles in.
  "software", "programmer", "programmierer(?:in)?", "programadora?", "programmeur", "softwareentwick\\w*", "webentwick\\w*", "anwendungsentwick\\w*", "systementwick\\w*", "fachinformatiker(?:in)?", "wirtschaftsinformatik\\w*", "informatiker(?:in)?", "informaticien(?:ne)?", "informatique", "inform[aá]tic[oa]", "entwickler(?:in)?", "d[ée]veloppeu(?:r|se)", "desarrollador(?:a)?", "sviluppatore", "ontwikkelaar", "(?:system)?utvecklare", "utvikler", "udvikler", "developers?",
  "dev ?ops", "devsecops", "ml ?ops", "sre", "site reliability", "front[ -]?end", "back[ -]?end", "full[ -]?stack", "android", "ios", "sdet", "webmaster",
  "(?:java|javascript|typescript|python|php|ruby|rust|golang|scala|kotlin|swift|react|angular|node(?:\\.?js)?|sql|abap|cobol|mainframe|kubernetes|linux|unix|azure|aws|gcp|mulesoft|platform|infrastructure|network|systems? integration|application|applications|api|web|mobile|cloud|build and release|observability|storage|semiconductors?|ml|iot|identity|iam|voip|unified communications|gtm|prompt|forward deployed|perception|autonomy|flight software|embedded|firmware|asic|fpga|vlsi|rtl|silicon|analog|mixed[ -]signal|rf|radio frequency|pcb|hardware|electronics?|robotics?|mechatronics?) " + role,
  // Data and AI.
  "machine learning", "deep learning", "computer vision", "natural language processing", "artificial intelligence", "ai", "gen ?ai", "genai", "llms?", "applied scientists?", "members? of technical staff",
  "data (?:& ai|and ai|analy\\w*|architect\\w*|engineer\\w*|scientists?|science|platforms?|governance|stewards?|warehous\\w*|model\\w*|quality|products?|visuali[sz]ation|migration|management|strategy|operations|integration|infrastructure|protection engineer\\w*)", "analista de datos", "ing[eé]nieur\\w* data", "business intelligence", "(?:bi|analytics|power ?bi|tableau|database|etl) " + role, "power bi", "dba", "gis",
  // Security, systems and support.
  "cyber\\w*", "(?:information|it|network|cloud|application|product|infrastructure|data|offensive) security", "infosec", "penetration test\\w*", "pen ?tester", "soc analysts?", "security (?:engineer\\w*|architects?|researchers?)",
  "(?:solutions?|enterprise|technical|integration|domain|digital|systems?|information) architects?", "(?:systems?|network|database|server) administrat\\w*", "sys ?admin", "systemadministrator(?:in)?", "information technology", "information systems?", "help ?desk", "service ?desk", "desktop support", "(?:technical|application|applications|software|level [123]|tier [123]|l[123]) support", "technical (?:program|programme|project|product|delivery|account) managers?",
  "(?:cto|ciso|cio)", "chief (?:technology|information|data|ai|digital|product) officer", "tech lead\\w*", "tech support", "netzwerk\\w*", "(?:head|director|vp|vice president),? (?:of )?technology", "technolog(?:y|ies) (?:risk|audit|director|analysts?|consultants?|transformation)", "digital (?:transformation|product\\w*|technolog\\w*|platforms?|solutions?)", "scrum masters?", "agile (?:coach|delivery|project|lead|master)\\w*", "product owners?", "(?:technical|software|platform|saas|mobile|api|web|app|apps|ecommerce|e-commerce|payments) product (?:managers?|management|lead|director)",
  "product designers?", "ux", "ui", "user (?:experience|interface|research\\w*)", "interaction design\\w*", "web design\\w*",
  // Platforms people specialise in, and hardware.
  "salesforce", "servicenow", "sap", "abap", "netsuite", "workday (?:hris|hcm|integrations?|" + role.slice(3), "sharepoint", "dynamics (?:365|crm|ax|nav)", "d365", "cloud", "erp", "crm " + role, "blockchain", "web3", "crypto(?:currenc\\w*|graph\\w*)?", "defi", "solidity", "smart contracts?",
  "robotics?", "firmware", "embedded (?:software|systems?|linux|c|developer\\w*|engineer\\w*)", "fpga", "asic", "vlsi", "quantum (?:comput\\w*|software|algorithm\\w*|hardware|engineer\\w*|research\\w*|scientists?|physic\\w*|error)", "autonomous (?:vehicles?|systems?|driving)",
  "game (?:designers?|producers?|artists?|director|programm\\w*|testers?)", "gameplay", "level designers?", "technical artists?", "technical writers?", "documentation engineers?", "qa (?:engineer\\w*|analysts?|automation|testers?|leads?|managers?|specialists?)", "software test\\w*", "test automation", "automation testers?", "testautomat\\w*",
].join("|");
/** Work that only shares a word with technology. */
const OTHER = [
  "(?:business|land|property|real estate|housing|curriculum|instructional|learning|training|talent|people|franchise|market|sales|territory|partnerships?|leadership|recipe|formulation|menu|content|course|workforce|fund|community|child|youth|early childhood|project|program|programme|supplier|vendor|economic|retail|store|restaurant|hotel|wind|solar|renewables?|energy) developers?",
  "(?:hvac|refrigeration|mechanical|electrical|civil|structural|plumbing|fire(?: protection| alarm| sprinkler)?|lighting|landscape|irrigation|naval|interior|heritage|roof(?:ing)?|facade|bridge|highway|traffic|water|wastewater|sewer|geotechnical|rail(?:way)?|track|social|green|blue|transport\\w*|energy|civic|hospital|school|campus|physical|critical|power|utility|utilities|gas|pipeline|road) (?:& |and )?(?:infrastructure|network|systems?|applications?|platform) " + role,
].join("|");
export const TECH_TITLE = `\\b(?:${TECH})\\b|\\.net\\b|\\bc#|\\bc\\+\\+`, OTHER_TITLE = `\\b(?:${OTHER})\\b`;
const lands = "(?:DE|AT|CH|FR|ES|PT|NL|BE|UK|EN|PL)";
/** "IT" in capitals, because the small word is part of many other titles. In "DE/IT/FR" it is Italian. */
export const IT_TITLE = `(?<![A-Za-z]|${lands}/)IT(?![A-Za-z]|/${lands}(?![A-Za-z]))`;
const tech = new RegExp(TECH_TITLE, "i"), other = new RegExp(OTHER_TITLE, "i"), it = new RegExp(IT_TITLE);
export const techTitle = (title: string) => (tech.test(title) && !other.test(title)) || it.test(title);
/** One of the patterns above for PostgreSQL. */
export const forPostgres = (pattern: string) => pattern.replace(/\\b/g, "\\y").replace(/'/g, "''");
