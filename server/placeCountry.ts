// Which country an employer's location label names. Used to review new boards at volume.
// A label is approved only when every step here is certain. Anything else stays unresolved
// and is never published, so a missed role is always preferred to a misplaced one.
import { abroad } from "./countries.ts";
import { worldCountries } from "./worldIndex.ts";

/** The founder's order, 21 December 2026: the UK first, then Ireland and western Europe. */
export const TARGETS = [
  "GB", "DE", "NL", "ES", "PT", "FR", "IE", "BE", "AT", "CH", "SE", "DK", "NO", "FI",
  "PL", "IT", "CZ", "EE", "LT", "LV", "RO", "HU", "GR", "LU", "BG", "SK", "SI", "HR", "CY", "MT",
] as const;
const target = new Set<string>(TARGETS);
export const targetRank = (code: string) => {
  const i = (TARGETS as readonly string[]).indexOf(code);
  return i < 0 ? TARGETS.length : i;
};

// Bare city names that hiring labels use without a country. Only places whose name, on an
// employer's own board, means one city. Shared names go in SHARED instead.
const CITIES: Record<string, string> = {
  GB: "london|greater london|edinburgh|glasgow|leeds|sheffield|cardiff|belfast|milton keynes|nottingham|leicester|coventry|southampton|brighton|brighton and hove|bournemouth|cheltenham|swindon|guildford|basingstoke|newcastle upon tyne|stoke-on-trent|wolverhampton|huddersfield|harrogate|swansea|dundee|farnborough|maidenhead|bracknell|woking|stevenage|leatherhead|loughborough|macclesfield|stockport|salford",
  DE: "berlin|münchen|munich|muenchen|hamburg|köln|koeln|cologne|frankfurt|frankfurt am main|düsseldorf|dusseldorf|duesseldorf|stuttgart|leipzig|dresden|nürnberg|nuremberg|nuernberg|hannover|hanover|bremen|essen|dortmund|bonn|karlsruhe|mannheim|heidelberg|augsburg|münster|muenster|bielefeld|bochum|wuppertal|mainz|wiesbaden|darmstadt|aachen|kiel|lübeck|rostock|erfurt|jena|potsdam|magdeburg|kassel|braunschweig|wolfsburg|regensburg|würzburg|ingolstadt|ulm|heilbronn|göttingen|paderborn|osnabrück|oldenburg|freiburg|freiburg im breisgau|konstanz|saarbrücken|koblenz|garching|ismaning|unterföhring|walldorf|böblingen|sindelfingen|ludwigsburg|erlangen|fürth|bamberg|bayreuth|chemnitz|halle \\(saale\\)|leverkusen|duisburg|krefeld|mönchengladbach|neuss|ratingen|eschborn|offenbach|offenbach am main|hanau|gütersloh|siegen|trier|passau|rosenheim|landshut|reutlingen|tübingen",
  NL: "amsterdam|rotterdam|utrecht|eindhoven|den haag|the hague|groningen|tilburg|breda|nijmegen|arnhem|haarlem|amersfoort|almere|enschede|apeldoorn|zwolle|leiden|delft|maastricht|'s-hertogenbosch|den bosch|hilversum|hoofddorp|schiphol|veldhoven|amstelveen|diemen|gouda|zaandam|deventer",
  ES: "madrid|barcelona|sevilla|seville|málaga|malaga|bilbao|zaragoza|alicante|murcia|palma de mallorca|san sebastián|donostia|vigo|a coruña|gijón|oviedo|pamplona|sabadell|terrassa|sant cugat del vallès|l'hospitalet de llobregat|esplugues de llobregat|alcobendas|pozuelo de alarcón",
  PT: "lisboa|lisbon|porto|oporto|braga|coimbra|aveiro|leiria|faro|setúbal|oeiras|matosinhos|vila nova de gaia|guimarães|funchal",
  FR: "paris|marseille|toulouse|nantes|bordeaux|lille|strasbourg|montpellier|rennes|grenoble|sophia antipolis|sophia-antipolis|aix-en-provence|la défense|la defense|boulogne-billancourt|levallois-perret|neuilly-sur-seine|issy-les-moulineaux|courbevoie|puteaux|villeurbanne|clermont-ferrand|annecy|dijon|angers|saint-denis|montreuil|massy|saclay|palaiseau",
  IE: "dublin|cork|galway|limerick|kilkenny|sligo|athlone|dundalk|drogheda|dún laoghaire|dun laoghaire|maynooth|leixlip",
  BE: "brussels|bruxelles|brussel|antwerp|antwerpen|ghent|gent|leuven|liège|namur|mechelen|bruges|brugge|kortrijk|hasselt|zaventem|louvain-la-neuve",
  AT: "vienna|wien|graz|linz|salzburg|innsbruck|klagenfurt|dornbirn|wiener neustadt",
  CH: "zurich|zürich|zuerich|geneva|genève|geneve|basel|lausanne|bern|winterthur|zug|lucerne|luzern|st\\. gallen|lugano|neuchâtel",
  SE: "stockholm|göteborg|gothenburg|malmö|malmo|uppsala|linköping|västerås|örebro|norrköping|helsingborg|jönköping|umeå|lund|solna|luleå|skellefteå",
  DK: "copenhagen|københavn|kobenhavn|aarhus|odense|aalborg|kongens lyngby|ballerup|hellerup|søborg",
  NO: "oslo|bergen|trondheim|stavanger|kristiansand|tromsø|sandnes|drammen|fornebu|lysaker",
  FI: "helsinki|espoo|tampere|turku|oulu|vantaa|jyväskylä|lahti|kuopio",
  PL: "warsaw|warszawa|kraków|krakow|cracow|wrocław|wroclaw|poznań|poznan|gdańsk|gdansk|gdynia|sopot|katowice|łódź|lodz|lublin|szczecin|rzeszów|gliwice",
  IT: "milan|milano|rome|roma|turin|torino|bologna|firenze|genova|genoa|padova|padua|verona|trento|bergamo|brescia|catania|palermo",
  CZ: "prague|praha|brno|ostrava|plzeň|olomouc",
  EE: "tallinn|tartu", LT: "vilnius|kaunas|klaipėda", LV: "riga",
  RO: "bucharest|bucurești|bucuresti|cluj-napoca|cluj|timișoara|timisoara|iași",
  HU: "budapest|debrecen", GR: "athens, greece|thessaloniki", LU: "luxembourg",
  BG: "sofia|plovdiv", SK: "bratislava|košice", SI: "ljubljana|maribor", HR: "zagreb", CY: "limassol|nicosia|larnaca", MT: "valletta|sliema|st julians",
};
const known = new Map<string, string>();
for (const [code, names] of Object.entries(CITIES))
  for (const name of names.replace(/\\/g, "").split("|")) known.set(name, code);
// UK, Irish and Spanish names shared with cities in the Americas. A bare label counts only on a
// board that already names that country outright, and never names the other one.
export const SHARED: Record<string, string> = {
  manchester: "GB", birmingham: "GB", bristol: "GB", cambridge: "GB", oxford: "GB", reading: "GB",
  liverpool: "GB", york: "GB", bath: "GB", exeter: "GB", plymouth: "GB", portsmouth: "GB",
  newcastle: "GB", derby: "GB", lincoln: "GB", norwich: "GB", aberdeen: "GB", warrington: "GB",
  slough: "GB", windsor: "GB", chester: "GB", worcester: "GB", gloucester: "GB", ipswich: "GB",
  waterford: "IE", valencia: "ES", granada: "ES", córdoba: "ES", florence: "IT", naples: "IT", lyon: "FR", nice: "FR", tours: "FR",
};
const NOISE =
  /\b(?:remote|hybrid|on[ -]?site|office|hq|headquarters?|home ?office|homeoffice|vor ort|or|oder|city|area|metropolitan|greater|centre|center|region|flexible|deutschlandweit|full[ -]?time|based)\b/gi;
const tidy = (part: string) =>
  part.replace(/\(([^)]*)\)/g, " $1 ").replace(NOISE, " ").replace(/^[\s,.:–-]+|[\s,.:–-]+$/g, "").replace(/\s+/g, " ").toLowerCase();
// Labels that speak for more than one country, or for none.
const VAGUE = /\b(?:excluding|except|outside|not|worldwide|global|anywhere|international|emea|apac|europe|european union|eu|dach|nordics|benelux|multiple locations|various)\b/i;

export type Evidence = { explicit: Set<string>; abroad: Set<string> };
/** What the whole board says about where it hires, to settle names two countries share. */
export function boardEvidence(labels: Iterable<string>): Evidence {
  const explicit = new Set<string>(), others = new Set<string>();
  for (const label of labels)
    for (const code of worldCountries(label)) (target.has(code) ? explicit : others).add(code);
  return { explicit, abroad: others };
}

function partCountry(part: string, evidence?: Evidence): string | null {
  const named = worldCountries(part);
  if (named.length === 1) return target.has(named[0]) ? named[0] : null;
  if (named.length) return null;
  const text = tidy(part);
  if (!text) return null;
  // "Berlin, DE" and "Berlin (Mitte)": the first field names the place, the rest may qualify it.
  const [first, ...rest] = text.split(/\s*,\s*/);
  const code = known.get(text) ?? known.get(first);
  if (code) {
    if (abroad(part, code)) return null;
    // A second field must be this country's code, or another place in the same country.
    return rest.every((r) => !r || r === code.toLowerCase() || known.get(r) === code || !/^[a-z]{2}$/.test(r)) ? code : null;
  }
  const shared = Object.hasOwn(SHARED, first) ? SHARED[first] : undefined;
  if (!shared || rest.some((r) => r && r !== shared.toLowerCase()) || abroad(part, shared)) return null;
  return evidence?.explicit.has(shared) && !["US", "CA", "AU", "MX", "VE", "CO"].some((c) => evidence.abroad.has(c)) ? shared : null;
}

/** The one country a label is filed under: the highest priority place it names. Null when any
 *  doubt remains. The employer's full wording is always kept and shown. */
export function placeCountry(label: string | null, evidence?: Evidence): string | null {
  if (!label || label.length > 500 || VAGUE.test(label)) return null;
  const parts = label.split(/[;|\n/•·]|\s+(?:or|oder|and|und|&)\s+/i).map((p) => p.trim()).filter(Boolean);
  const found = parts.map((p) => partCountry(p, evidence)).filter((c): c is string => c !== null);
  if (found.length) return found.sort((a, b) => targetRank(a) - targetRank(b))[0];
  // "Berlin, Hamburg, München": commas used as a list, every field a known city.
  const fields = label.split(",").map(tidy).filter(Boolean);
  const codes = fields.map((f) => known.get(f));
  return fields.length > 1 && codes.every(Boolean) ? codes.sort((a, b) => targetRank(a!) - targetRank(b!))[0]! : null;
}
