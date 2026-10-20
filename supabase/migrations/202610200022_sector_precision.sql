-- Sector precision: drop words that are common in benefits or general engineering text
-- ("health insurance", "delivery", "agents", "players", "drivers", "contracts").
update ezjobs.sector_terms set pattern = '\m(healthcare|healthtech|clinical|clinicians?|patients?|medical|medicine|biotech|pharma\w*|nhs|hospitals?|therapeutics|diagnostics?|drug discovery|life sciences|digital health)\M' where sector = 'health';
update ezjobs.sector_terms set pattern = '\m(llms?|large language models?|generative ai|genai|machine learning|artificial intelligence|foundation models?|ai research|frontier models?|model training|ai safety|ai-native|ai-first)\M' where sector = 'ai';
update ezjobs.sector_terms set pattern = '\m(food|restaurants?|grocer\w*|meals?|recipes?|food delivery|takeaways?|chefs?|dining|nutrition)\M', threshold = 4 where sector = 'food';
update ezjobs.sector_terms set pattern = '\m(games?|gaming|gameplay|game studios?|unreal engine|esports|game developers?)\M', threshold = 4 where sector = 'games';
update ezjobs.sector_terms set pattern = '\m(travel|travell?ers?|trips?|flights?|hotels?|mobility|rail|trains?|automotive|autonomous vehicles?|ride-hailing|freight|airlines?)\M' where sector = 'mobility';
update ezjobs.sector_terms set pattern = '\m(legaltech|lawyers?|law firms?|solicitors?|litigation|legal teams?|legal professionals?|in-house counsel)\M', threshold = 3 where sector = 'legal';
update ezjobs.sector_terms set pattern = '\m(cybersecurity|cyber security|security operations|threat intelligence|vulnerabilit\w*|siem|penetration testing|identity security|zero trust|malware|endpoint security|attack surface)\M' where sector = 'security';
select ezjobs.refresh_company_sectors();
