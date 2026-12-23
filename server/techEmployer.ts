// Which employers are technology companies. The Job List and the map open on their roles and on technology work anywhere.
// Weighed on 23 December 2026 against 1,945 employers read by name. scripts/index/tech.txt holds those answers, which win.
import { techTitle } from "../shared/techTitles.ts";

/** Words technology employers describe themselves with. */
const described = /\b(?:saas|software|platform|start-?up|scale-?up|series [a-e]\b|venture[- ]backed|fintech|healthtech|proptech|edtech|insurtech|climate tech|deep ?tech|artificial intelligence|machine learning|ai|api|cloud|cyber ?security|e-?commerce|blockchain|crypto|robotics|semiconductor)\b/gi;
export const techWords = (advert: string) => new Set(advert.toLowerCase().match(described)).size;

const named = /\b(?:software|\w+soft|ai|cyber\w*|robotics?|semiconductors?|cloud\w*|saas|comput(?:ing|ers?)|informati(?:k|ca|que)|it[- ](?:services?|solutions?|consulting|systems?)|data ?(?:cent(?:er|re)s?|systems?|science)|analytics|blockchain|crypto|web3|fintech|games?|gaming|interactive|apps?|\w+bit)\b|\w\.(?:io|ai|app|dev|tech)\b/i;
const hinted = /\b(?:technolog(?:y|ies)|technologie[ns]?|\w*tech|\w*labs?|digital|data|systems?|networks?|electronics?|online|platforms?|satellites?|space|photonics|autonom\w+|quantum)\b/i;
const elsewhere = /\b(?:hospitals?|clinics?|health ?care|medical|dental|dentistry|orthodontics|veterinary|universit\w+|college|schools?|academy|education|church|ministries|diocese|city of|county|state of|district|council|borough|authority|government|bank|banks|banking|credit union|insurance|mutual|capital|partners|advis[eo]rs?|advisory|wealth|asset|law|legal|llp|attorneys|construction|contract(?:ors?|ing)|builders?|building|homes?|housing|propert(?:y|ies)|realty|real estate|architects?|engineering|surveyors|roofing|plumbing|hvac|electric|electrical|mechanical|landscap\w*|foods?|foodservice|restaurants?|coffee|bakery|brewing|beverages?|farms?|dairy|hotels?|resorts?|hospitality|casino|foundation|giving|charity|association|society|museum|theatre|theater|energy|oil|gas|petroleum|mining|minerals|solar|utilities|water|environmental|waste|recycling|pharma\w*|therapeutics?|bio\w+|genetics|diagnostics|logistics|transport\w*|trucking|freight|shipping|airlines?|airways|airport|motors?|automotive|tires?|manufacturing|steel|metals?|chemicals?|plastics?|packaging|furniture|fashion|apparel|clothing|shoes?|jewel\w*|beauty|cosmetics|retail|stores?|supermarkets?|care|senior living|nursing|hospice|rehabilitation|fitness|sports?|golf|events?|travel|tours|clean|cleaning|security services)\b/i;

export interface Employer { name: string; /** Hiring systems its roles come from. */ systems: Iterable<string>; titles: string[]; /** techWords() of each advert that could be read whole. */ words: number[] }
/** Young technology companies choose Ashby, Greenhouse and Lever far more often than others do. */
export function techEmployer({ name, systems, titles, words }: Employer) {
  const used = new Set(systems), system = used.has("ashby") ? 2 : used.has("greenhouse") || used.has("lever") ? 1 : 0;
  const share = titles.filter(techTitle).length / (titles.length || 1), told = words.reduce((sum, n) => sum + n, 0) / (words.length || 1);
  return system + Math.min(2, share * 4) + Math.min(2, told / 2) + (named.test(name) ? 2.5 : hinted.test(name) ? 1.25 : 0) - (elsewhere.test(name) ? 1.75 : 0) >= 1.8;
}
/** Answers read by name: "slug  # Name" is a technology employer and "-slug  # Name" is not. */
export const reviewedTech = (text: string) => new Map(text.split("\n").flatMap((line) => { const m = /^(-?)([a-z0-9-]+)\s+#/.exec(line); return m ? [[m[2], !m[1]] as const] : []; }));
