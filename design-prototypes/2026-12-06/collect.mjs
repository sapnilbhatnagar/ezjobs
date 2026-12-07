// Cities beyond the UK for the "straight to roles" prototype (6 December 2026, second revision;
// 7 December: the founder's nine countries: UK, Ireland, Germany, the Netherlands, Spain, Portugal,
// Croatia, the United States and India).
// The public catalogue serves London and Manchester. For US, Indian and European cities this
// reads the same public job boards the product's collector reads (Greenhouse, Ashby, Lever,
// SmartRecruiters, Workable), GET only, a few at a time:
//   - every board in server/londonRegistry.json (many of those employers hire worldwide), and
//   - a short reviewed list of employers with large Indian, European or US offices (EXTRA below),
//     each kept only if its board answers with roles.
// It keeps roles posted in the last 21 days whose listed location names one of the cities, and
// applies the free plan's rules before anything is written: one company in four is open with half
// of its roles; every other company becomes "Company #N" with no name, logo, website, title or link.
// Positions are city-wide, as the product places city-only employers: a stable hash spread around
// the city (or the named district, such as Palo Alto or Gurugram), never an office address.
//
// Writes data/world-cities.json and data/snapshot-roles-<city>.json (no posting text). The text of
// open roles goes to the git-ignored .cache/world/, so employer text is never committed.
//   node design-prototypes/2026-12-06/collect.mjs
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const CACHE = path.join(here, ".cache/world");
const DAY = 864e5;
const FRESH_DAYS = 21;
const MIN_ROLES = 5; // 7 December: every city in the nine countries with at least five fresh roles
const now = Date.now();

/* ---------- Cities ---------- */
// Each city has districts; a district's words find it in a listing, its point is where its
// city-wide pins gather. `after` guards rule out namesakes ("Dublin, OH", "Cambridge" in England).
const notState = (...codes) => new RegExp(`^\\s*,?\\s*(?:${codes.join("|")})\\b`, "i");
const needs = (re) => ({ need: re });
const COUNTRY = { GB: ["United Kingdom", "GBP"], IE: ["Ireland", "EUR"], DE: ["Germany", "EUR"], NL: ["Netherlands", "EUR"], ES: ["Spain", "EUR"], PT: ["Portugal", "EUR"], HR: ["Croatia", "EUR"], US: ["United States", "USD"], IN: ["India", "INR"] };
/** A one-district city: id, label, country, point, zoom, the words that find it, and optional guards. */
const one = (id, label, country, at, re, { zoom = 12.6, after, short, min } = {}) => ({ id, label, short, country, region: COUNTRY[country][0], currency: COUNTRY[country][1], zoom, min, areas: [{ name: label, re, at, main: true, after }] });
const not = (re) => ({ not: re });
// More cities in each of the founder's nine countries (7 December 2026), after RemJobs' city lists.
// London and Manchester come from the live catalogue, so they are not read here.
const MORE = [
  one("edinburgh", "Edinburgh", "GB", [55.953, -3.19], /\bedinburgh\b/i),
  one("glasgow", "Glasgow", "GB", [55.861, -4.251], /\bglasgow\b/i, { after: not(notState("ky", "kentucky", "mt", "de")) }),
  one("bristol", "Bristol", "GB", [51.455, -2.588], /\bbristol\b/i, { after: not(notState("ct", "tn", "va", "pa", "ri", "connecticut", "tennessee")) }),
  one("birmingham", "Birmingham", "GB", [52.48, -1.9], /\bbirmingham\b/i, { after: not(notState("al", "alabama", "mi", "michigan")) }),
  one("cambridge-uk", "Cambridge", "GB", [52.205, 0.12], /\bcambridge\b/i, { after: not(notState("ma", "massachusetts", "on", "ontario")) }),
  one("oxford", "Oxford", "GB", [51.752, -1.258], /\boxford\b/i, { after: not(notState("ms", "oh", "ct", "al", "mississippi", "ohio")) }),
  one("leeds", "Leeds", "GB", [53.797, -1.547], /\bleeds\b/i),
  one("belfast", "Belfast", "GB", [54.597, -5.93], /\bbelfast\b/i, { after: not(notState("me", "maine")) }),
  one("reading", "Reading", "GB", [51.455, -0.97], /\breading\b/i, { after: not(notState("pa", "pennsylvania", "ma")) }),
  one("milton-keynes", "Milton Keynes", "GB", [52.04, -0.76], /\bmilton keynes\b/i),
  one("brighton", "Brighton", "GB", [50.823, -0.137], /\bbrighton\b/i, { after: not(notState("ma", "mi", "co", "ny")) }),
  one("liverpool", "Liverpool", "GB", [53.405, -2.98], /\bliverpool\b/i, { after: not(notState("ny", "nsw", "australia")) }),
  one("sheffield", "Sheffield", "GB", [53.381, -1.47], /\bsheffield\b/i),
  one("nottingham", "Nottingham", "GB", [52.954, -1.158], /\bnottingham\b/i),
  one("cardiff", "Cardiff", "GB", [51.481, -3.18], /\bcardiff\b/i),
  one("cork", "Cork", "IE", [51.898, -8.475], /\bcork\b/i),
  one("galway", "Galway", "IE", [53.27, -9.057], /\bgalway\b/i),
  one("limerick", "Limerick", "IE", [52.664, -8.623], /\blimerick\b/i),
  one("frankfurt", "Frankfurt", "DE", [50.11, 8.68], /\bfrankfurt\b(?!\s*(?:an der|\(oder))/i),
  one("cologne", "Cologne", "DE", [50.937, 6.96], /\b(?:cologne|köln|koeln)\b/i),
  one("dusseldorf", "Düsseldorf", "DE", [51.227, 6.774], /\b(?:düsseldorf|dusseldorf|duesseldorf)\b/i),
  one("stuttgart", "Stuttgart", "DE", [48.776, 9.18], /\bstuttgart\b/i),
  one("leipzig", "Leipzig", "DE", [51.34, 12.375], /\bleipzig\b/i),
  one("karlsruhe", "Karlsruhe", "DE", [49.007, 8.404], /\bkarlsruhe\b/i),
  one("dresden", "Dresden", "DE", [51.05, 13.738], /\bdresden\b/i),
  one("nuremberg", "Nuremberg", "DE", [49.452, 11.077], /\b(?:nuremberg|nürnberg|nuernberg)\b/i),
  one("rotterdam", "Rotterdam", "NL", [51.922, 4.48], /\brotterdam\b/i),
  one("utrecht", "Utrecht", "NL", [52.09, 5.12], /\butrecht\b/i),
  one("eindhoven", "Eindhoven", "NL", [51.441, 5.478], /\beindhoven\b/i),
  one("the-hague", "The Hague", "NL", [52.07, 4.3], /\b(?:the hague|den haag|'s-gravenhage)\b/i),
  one("valencia", "Valencia", "ES", [39.47, -0.376], /\bvalencia\b/i, { after: not(notState("ca", "california", "venezuela", "carabobo")) }),
  one("malaga", "Málaga", "ES", [36.72, -4.42], /\bm[aá]laga\b/i),
  one("seville", "Seville", "ES", [37.389, -5.984], /\b(?:seville|sevilla)\b/i),
  one("bilbao", "Bilbao", "ES", [43.263, -2.935], /\bbilbao\b/i),
  one("braga", "Braga", "PT", [41.545, -8.426], /\bbraga\b/i),
  one("coimbra", "Coimbra", "PT", [40.205, -8.42], /\bcoimbra\b/i),
  one("rijeka", "Rijeka", "HR", [45.327, 14.442], /\brijeka\b/i, { min: 1 }),
  one("osijek", "Osijek", "HR", [45.555, 18.695], /\bosijek\b/i, { min: 1 }),
  one("atlanta", "Atlanta", "US", [33.763, -84.39], /\batlanta\b/i, { zoom: 12 }),
  one("miami", "Miami", "US", [25.774, -80.19], /\b(?:miami|fort lauderdale)\b/i, { zoom: 12 }),
  one("dallas", "Dallas", "US", [32.78, -96.8], /\b(?:dallas|plano|irving|fort worth|frisco)\b/i, { zoom: 11.4 }),
  one("houston", "Houston", "US", [29.76, -95.37], /\bhouston\b/i, { zoom: 11.6 }),
  one("philadelphia", "Philadelphia", "US", [39.952, -75.165], /\bphiladelphia\b/i),
  one("san-diego", "San Diego", "US", [32.715, -117.16], /\bsan diego\b/i, { zoom: 12 }),
  one("phoenix", "Phoenix", "US", [33.448, -112.074], /\b(?:phoenix|scottsdale|tempe|chandler)\b/i, { zoom: 11.4 }),
  one("minneapolis", "Minneapolis", "US", [44.978, -93.265], /\b(?:minneapolis|st\.? paul)\b/i),
  one("salt-lake-city", "Salt Lake City", "US", [40.76, -111.89], /\b(?:salt lake city|lehi)\b/i, { zoom: 11.4 }),
  one("raleigh", "Raleigh-Durham", "US", [35.85, -78.75], /\b(?:raleigh|durham|research triangle)\b/i, { short: "Raleigh", zoom: 11, after: not(/^\s*,?\s*(?:uk|england|united kingdom)\b/i) }),
  one("nashville", "Nashville", "US", [36.162, -86.781], /\bnashville\b/i),
  one("pittsburgh", "Pittsburgh", "US", [40.44, -79.996], /\bpittsburgh\b/i),
  one("portland", "Portland", "US", [45.52, -122.68], /\bportland\b/i, { after: not(notState("me", "maine")) }),
  one("ahmedabad", "Ahmedabad", "IN", [23.022, 72.571], /\bahmedabad\b/i),
  one("kolkata", "Kolkata", "IN", [22.572, 88.364], /\b(?:kolkata|calcutta)\b/i),
  one("kochi", "Kochi", "IN", [9.98, 76.28], /\b(?:kochi|cochin)\b/i),
  one("jaipur", "Jaipur", "IN", [26.912, 75.787], /\bjaipur\b/i),
  one("chandigarh", "Chandigarh", "IN", [30.733, 76.779], /\b(?:chandigarh|mohali)\b/i),
  one("coimbatore", "Coimbatore", "IN", [11.017, 76.956], /\bcoimbatore\b/i),
];
export const WORLD = [
  // United States
  { id: "new-york", label: "New York", country: "US", region: "United States", currency: "USD", zoom: 12.4, areas: [
    { name: "Brooklyn", re: /\bbrooklyn\b/i, at: [40.6928, -73.9903] },
    { name: "New York", re: /\b(?:new york(?!\s+state)|nyc|manhattan)\b/i, at: [40.7411, -73.9897], main: true },
  ] },
  { id: "san-francisco", label: "San Francisco Bay Area", short: "San Francisco", country: "US", region: "United States", currency: "USD", zoom: 11.6, areas: [
    { name: "South San Francisco", re: /\bsouth san francisco\b/i, at: [37.6547, -122.4077] },
    { name: "San Francisco", re: /\b(?:san francisco|sf bay area|bay area|\bsf\b)\b/i, at: [37.7875, -122.399], main: true },
    { name: "Oakland", re: /\b(?:oakland|emeryville|berkeley)\b/i, at: [37.8044, -122.2712] },
    { name: "Palo Alto", re: /\b(?:palo alto|menlo park)\b/i, at: [37.4443, -122.1598] },
    { name: "Mountain View", re: /\bmountain view\b/i, at: [37.3894, -122.0819] },
    { name: "Sunnyvale", re: /\b(?:sunnyvale|santa clara|cupertino)\b/i, at: [37.3688, -122.0363] },
    { name: "San Jose", re: /\bsan jos[eé]\b/i, at: [37.3337, -121.8907], after: { not: /^\s*,?\s*costa rica/i } },
    { name: "Redwood City", re: /\b(?:redwood city|san mateo|foster city|san carlos)\b/i, at: [37.4852, -122.2364] },
  ] },
  { id: "seattle", label: "Seattle", country: "US", region: "United States", currency: "USD", zoom: 12, areas: [
    { name: "Seattle", re: /\bseattle\b/i, at: [47.6097, -122.3331], main: true },
    { name: "Bellevue", re: /\b(?:bellevue|redmond|kirkland)\b/i, at: [47.6101, -122.2015], after: needs(/^\s*,?\s*(?:wa|washington)\b/i) },
  ] },
  { id: "boston", label: "Boston", country: "US", region: "United States", currency: "USD", zoom: 12.6, areas: [
    { name: "Boston", re: /\bboston\b/i, at: [42.3503, -71.081], main: true, after: { not: /^\s*,?\s*(?:lincolnshire|uk|england)\b/i } },
    { name: "Cambridge", re: /\b(?:cambridge|somerville)\b/i, at: [42.3629, -71.0901], after: needs(/^\s*,?\s*(?:ma|massachusetts)\b/i) },
  ] },
  { id: "austin", label: "Austin", country: "US", region: "United States", currency: "USD", zoom: 12.6, areas: [{ name: "Austin", re: /\baustin\b/i, at: [30.2729, -97.7444], main: true }] },
  { id: "chicago", label: "Chicago", country: "US", region: "United States", currency: "USD", zoom: 12.6, areas: [{ name: "Chicago", re: /\bchicago\b/i, at: [41.8837, -87.648], main: true }] },
  { id: "los-angeles", label: "Los Angeles", country: "US", region: "United States", currency: "USD", zoom: 11.4, areas: [
    { name: "Los Angeles", re: /\blos angeles\b/i, at: [34.048, -118.255], main: true },
    { name: "Santa Monica", re: /\b(?:santa monica|venice, ca)\b/i, at: [34.025, -118.48] },
    { name: "Culver City", re: /\b(?:culver city|playa vista)\b/i, at: [34.0211, -118.3965] },
  ] },
  { id: "denver", label: "Denver", country: "US", region: "United States", currency: "USD", zoom: 12, areas: [
    { name: "Denver", re: /\bdenver\b/i, at: [39.748, -104.995], main: true },
    { name: "Boulder", re: /\bboulder\b/i, at: [40.015, -105.2705] },
  ] },
  { id: "washington-dc", label: "Washington, DC", short: "Washington", country: "US", region: "United States", currency: "USD", zoom: 12.4, areas: [
    { name: "Washington", re: /\bwashington,?\s*d\.?c\.?\b|\bwashington dc\b/i, at: [38.903, -77.036], main: true },
    { name: "Arlington", re: /\barlington\b/i, at: [38.8816, -77.091], after: needs(/^\s*,?\s*(?:va|virginia)\b/i) },
  ] },
  // India
  { id: "bengaluru", label: "Bengaluru", country: "IN", region: "India", currency: "INR", zoom: 12, areas: [{ name: "Bengaluru", re: /\b(?:bengaluru|bangalore)\b/i, at: [12.975, 77.605], main: true }] },
  { id: "mumbai", label: "Mumbai", country: "IN", region: "India", currency: "INR", zoom: 12, areas: [
    { name: "Navi Mumbai", re: /\bnavi mumbai\b/i, at: [19.033, 73.0297] },
    { name: "Mumbai", re: /\b(?:mumbai|bombay)\b/i, at: [19.066, 72.865], main: true },
  ] },
  { id: "delhi-ncr", label: "Delhi NCR", short: "Delhi", country: "IN", region: "India", currency: "INR", zoom: 11, areas: [
    { name: "Gurugram", re: /\b(?:gurugram|gurgaon|delhi ncr|\bncr\b)\b/i, at: [28.495, 77.0895], main: true },
    { name: "Noida", re: /\bnoida\b/i, at: [28.627, 77.373] },
    { name: "New Delhi", re: /\b(?:new delhi|delhi)\b(?!\s*ncr)/i, at: [28.6315, 77.2167] },
  ] },
  { id: "hyderabad", label: "Hyderabad", country: "IN", region: "India", currency: "INR", zoom: 12, areas: [
    { name: "Hyderabad", re: /\bhyderabad\b/i, at: [17.4474, 78.3762], main: true, after: { not: /^\s*,?\s*(?:pakistan|sindh)\b/i } },
  ] },
  { id: "pune", label: "Pune", country: "IN", region: "India", currency: "INR", zoom: 12, areas: [{ name: "Pune", re: /\bpune\b/i, at: [18.5204, 73.8567], main: true }] },
  { id: "chennai", label: "Chennai", country: "IN", region: "India", currency: "INR", zoom: 12, areas: [{ name: "Chennai", re: /\b(?:chennai|madras)\b/i, at: [13.05, 80.24], main: true }] },
  // Europe
  { id: "dublin", label: "Dublin", country: "IE", region: "Europe", currency: "EUR", zoom: 12.6, areas: [
    { name: "Dublin", re: /\bdublin\b/i, at: [53.342, -6.25], main: true, after: { not: notState("ca", "oh", "california", "ohio", "ga", "va") } },
  ] },
  { id: "berlin", label: "Berlin", country: "DE", region: "Europe", currency: "EUR", zoom: 12.4, areas: [
    { name: "Berlin", re: /\bberlin\b/i, at: [52.52, 13.405], main: true, after: { not: notState("nh", "ct", "md", "nj", "wi", "pa", "vt") } },
  ] },
  { id: "munich", label: "Munich", country: "DE", region: "Europe", currency: "EUR", zoom: 12.4, areas: [{ name: "Munich", re: /\b(?:munich|münchen|muenchen)\b/i, at: [48.14, 11.565], main: true }] },
  { id: "amsterdam", label: "Amsterdam", country: "NL", region: "Europe", currency: "EUR", zoom: 12.6, areas: [{ name: "Amsterdam", re: /\bamsterdam\b/i, at: [52.36, 4.89], main: true }] },
  { id: "madrid", label: "Madrid", country: "ES", region: "Europe", currency: "EUR", zoom: 12.4, areas: [{ name: "Madrid", re: /\bmadrid\b/i, at: [40.43, -3.69], main: true }] },
  { id: "barcelona", label: "Barcelona", country: "ES", region: "Europe", currency: "EUR", zoom: 12.6, areas: [{ name: "Barcelona", re: /\bbarcelona\b/i, at: [41.397, 2.165], main: true }] },
  { id: "hamburg", label: "Hamburg", country: "DE", region: "Europe", currency: "EUR", zoom: 12.4, areas: [{ name: "Hamburg", re: /\bhamburg\b/i, at: [53.552, 9.99], main: true }] },
  { id: "porto", label: "Porto", country: "PT", region: "Europe", currency: "EUR", zoom: 12.8, areas: [{ name: "Porto", re: /\b(?:porto|oporto)\b/i, at: [41.155, -8.625], main: true, after: { not: /^\s*,?\s*(?:alegre|rico|velho|seguro)\b/i } }] },
  // Croatia (the founder's list, 7 December 2026): shown whatever its size, so the count is honest.
  { id: "zagreb", label: "Zagreb", country: "HR", region: "Europe", currency: "EUR", zoom: 12.6, min: 1, areas: [{ name: "Zagreb", re: /\bzagreb\b/i, at: [45.807, 15.975], main: true }] },
  { id: "split", label: "Split", country: "HR", region: "Europe", currency: "EUR", zoom: 13, min: 1, areas: [{ name: "Split", re: /\bsplit\b(?=\s*(?:,\s*croatia|,\s*hr\b|$))/i, at: [43.509, 16.44], main: true }] },
  { id: "lisbon", label: "Lisbon", country: "PT", region: "Europe", currency: "EUR", zoom: 12.6, areas: [{ name: "Lisbon", re: /\b(?:lisbon|lisboa)\b/i, at: [38.725, -9.145], main: true }] },
  ...MORE,
];
// The city picker groups by country.
for (const c of WORLD) c.region = COUNTRY[c.country][0];

/** Every city (and district) a listed location names. */
export function citiesIn(location) {
  const text = String(location ?? "");
  const out = [];
  for (const city of WORLD) {
    for (const area of city.areas) {
      const re = new RegExp(area.re.source, area.re.flags.includes("g") ? area.re.flags : area.re.flags + "g");
      let hit = false;
      for (const m of text.matchAll(re)) {
        const after = text.slice(m.index + m[0].length, m.index + m[0].length + 32);
        if (area.after?.need && !area.after.need.test(after)) continue;
        if (area.after?.not && area.after.not.test(after)) continue;
        hit = true;
        break;
      }
      if (hit) {
        if (!out.some((o) => o.city === city)) out.push({ city, area });
        break; // Districts are listed from specific to general; the first that names it wins.
      }
    }
  }
  return out;
}

/* ---------- Employers with large offices outside the UK (reviewed list, kept if their board answers) ---------- */
// [display name, website, provider, board name]. Websites are the employers' own domains, for logos.
const EXTRA = [
  // India
  ["PhonePe", "phonepe.com", "greenhouse", "phonepe"],
  ["Postman", "postman.com", "greenhouse", "postman"],
  ["BrowserStack", "browserstack.com", "greenhouse", "browserstack"],
  ["Sprinklr", "sprinklr.com", "greenhouse", "sprinklr"],
  ["Innovaccer", "innovaccer.com", "greenhouse", "innovaccer"],
  ["ThoughtSpot", "thoughtspot.com", "greenhouse", "thoughtspot"],
  ["Mindtickle", "mindtickle.com", "greenhouse", "mindtickle"],
  ["Atlan", "atlan.com", "ashby", "atlan"],
  ["CRED", "cred.club", "lever", "cred"],
  ["Meesho", "meesho.com", "lever", "meesho"],
  ["Zepto", "zeptonow.com", "lever", "zepto"],
  ["Razorpay", "razorpay.com", "lever", "razorpay"],
  ["Urban Company", "urbancompany.com", "lever", "urbancompany"],
  ["Paytm", "paytm.com", "lever", "paytm"],
  ["upGrad", "upgrad.com", "lever", "upgrad"],
  ["Groww", "groww.in", "greenhouse", "groww"],
  ["Chargebee", "chargebee.com", "lever", "chargebee"],
  ["Freshworks", "freshworks.com", "smartrecruiters", "Freshworks"],
  // Croatia: employers with offices in Zagreb or Split; each is kept only if its board answers.
  ["Infobip", "infobip.com", "greenhouse", "infobip"],
  ["Microblink", "microblink.com", "greenhouse", "microblink"],
  ["Memgraph", "memgraph.com", "ashby", "memgraph"],
  ["Gideon", "gideon.ai", "lever", "gideonbrothers"],
  ["Sofascore", "sofascore.com", "greenhouse", "sofascore"],
  ["Rimac Technology", "rimac-technology.com", "smartrecruiters", "RimacTechnology"],
  ["ReversingLabs", "reversinglabs.com", "greenhouse", "reversinglabs"],
  ["Span", "span.eu", "greenhouse", "span"],
  ["Orqa", "orqafpv.com", "lever", "orqa"],
  // Europe
  ["N26", "n26.com", "greenhouse", "n26"],
  ["Trade Republic", "traderepublic.com", "greenhouse", "traderepublic"],
  ["Bitpanda", "bitpanda.com", "greenhouse", "bitpanda"],
  ["Mistral AI", "mistral.ai", "lever", "mistral"],
  ["Qonto", "qonto.com", "lever", "qonto"],
  ["Back Market", "backmarket.com", "lever", "backmarket"],
  ["Pigment", "pigment.com", "ashby", "pigment"],
  ["Spendesk", "spendesk.com", "lever", "spendesk"],
  ["Ledger", "ledger.com", "lever", "ledger"],
  ["Glovo", "glovoapp.com", "greenhouse", "glovo"],
  ["Typeform", "typeform.com", "greenhouse", "typeform"],
  ["TravelPerk", "travelperk.com", "greenhouse", "travelperk"],
  ["Factorial", "factorialhr.com", "greenhouse", "factorial"],
  ["DeepL", "deepl.com", "ashby", "DeepL"],
  ["Sennder", "sennder.com", "greenhouse", "sennder"],
  ["Delivery Hero", "deliveryhero.com", "smartrecruiters", "DeliveryHero"],
  ["Klarna", "klarna.com", "greenhouse", "klarna"],
  ["Doctolib", "doctolib.com", "greenhouse", "doctolib"],
  // United States
  ["Brex", "brex.com", "greenhouse", "brex"],
  ["Gusto", "gusto.com", "greenhouse", "gusto"],
  ["Instacart", "instacart.com", "greenhouse", "instacart"],
  ["Lyft", "lyft.com", "greenhouse", "lyft"],
  ["Dropbox", "dropbox.com", "greenhouse", "dropbox"],
  ["Twilio", "twilio.com", "greenhouse", "twilio"],
  ["Cloudflare", "cloudflare.com", "greenhouse", "cloudflare"],
  ["Discord", "discord.com", "greenhouse", "discord"],
  ["GitLab", "gitlab.com", "greenhouse", "gitlab"],
  ["Affirm", "affirm.com", "greenhouse", "affirm"],
  ["Chime", "chime.com", "greenhouse", "chime"],
  ["Squarespace", "squarespace.com", "greenhouse", "squarespace"],
  ["Anduril", "anduril.com", "greenhouse", "andurilindustries"],
];

/* ---------- The product's vocabularies, read from source so they stay in step ---------- */
async function families() {
  const source = await fs.readFile(path.join(repo, "src/lib/queryIntent.ts"), "utf8");
  const block = source.slice(source.indexOf("const roles: Family[]"), source.indexOf("const sectors: Family[]"));
  return [...block.matchAll(/\{\s*label:\s*"([^"]+)",\s*triggers:\s*\[[^\]]*\],\s*titles:\s*\[([^\]]*)\]\s*\}/g)].map((m) => ({
    label: m[1],
    titles: [...m[2].matchAll(/"([^"]+)"/g)].map((t) => t[1]),
  }));
}
export const LEVELS = [
  { label: "Intern or graduate", titles: ["intern", "graduate", "apprentice", "trainee", "entry", "placement"] },
  { label: "Junior", titles: ["junior", "jr", "associate"] },
  { label: "Senior", titles: ["senior", "sr"] },
  { label: "Lead or principal", titles: ["lead", "principal", "staff"] },
  { label: "Head or director", titles: ["head", "director", "vp", "vice president", "chief"] },
];
// Word-start prefixes, as the product's title search matches them.
const words = (s) => ` ${String(s).toLowerCase().replace(/[^a-z0-9&+#]+/g, " ").trim()} `;
const prefix = (p) => ` ${p.toLowerCase().replace(/[^a-z0-9&+# ]+/g, " ")}`;
const tagsFor = (title, groups) => {
  const w = words(title);
  return groups.map((g, i) => (g.titles.some((t) => w.includes(prefix(t))) ? i : -1)).filter((i) => i >= 0);
};

/* ---------- The free plan's rules (src/lib/accessRules.ts) ---------- */
function fnv1a(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}
const isOpenCompany = (id) => fnv1a(`company:${id}`) % 4 === 0;
const isOpenRole = (rid, cid) => isOpenCompany(cid) && fnv1a(`role:${rid}`) % 2 === 0;
const lockNumber = (id) => 1 + (fnv1a(`number:${id}`) % 999);
const mask = (id) => `lk-${fnv1a(`mask:${id}`).toString(36)}`;

/* ---------- Stable city-wide positions (after server/cityMapLayout.ts placeInCity) ---------- */
function spread(officeId, [lat, lng], main) {
  const hash = createHash("sha256").update(officeId).digest();
  const angle = (hash.readUInt32BE(0) / 4294967296) * 2 * Math.PI;
  const radius = (main ? 0.0025 : 0.0018) + (hash.readUInt32BE(4) / 4294967296) * (main ? 0.0105 : 0.006);
  return { lat: lat + radius * Math.sin(angle), lng: lng + (radius * Math.cos(angle)) / Math.cos((lat * Math.PI) / 180) };
}

/* ---------- Boards ---------- */
const UA = { "User-Agent": "EzJobs design prototype (read only)", Accept: "application/json" };
async function getJson(url, ms = 30000) {
  try {
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms) });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}
const workplaceWord = (v) => {
  const s = String(v ?? "").toLowerCase();
  if (/remote/.test(s)) return "Remote";
  if (/hybrid/.test(s)) return "Hybrid";
  if (/on.?site|office/.test(s)) return "On-site";
  return "Not stated";
};
const ashbyPlaces = (j) =>
  [...new Set([j.location, ...(Array.isArray(j.secondaryLocations) ? j.secondaryLocations.map((s) => s?.location) : [])].filter(Boolean))].join("; ");

/** One board's postings, normalised. Text is kept only in memory and written to the cache for open roles. */
async function readBoard(provider, slug) {
  if (provider === "greenhouse") {
    const d = await getJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs`);
    if (!Array.isArray(d?.jobs)) return null;
    return d.jobs.map((j) => ({
      jobId: String(j.id),
      title: j.title ?? "",
      location: j.location?.name ?? "",
      workplace: workplaceWord(/remote|hybrid/i.test(j.location?.name ?? "") ? j.location.name : ""),
      team: "",
      url: j.absolute_url ?? "",
      posted: j.first_published ?? null,
      text: null,
    }));
  }
  if (provider === "ashby") {
    const d = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(slug)}?includeCompensation=true`, 45000);
    if (!Array.isArray(d?.jobs)) return null;
    return d.jobs
      .filter((j) => j.isListed !== false)
      .map((j) => ({
        jobId: String(j.id),
        title: j.title ?? "",
        location: ashbyPlaces(j),
        workplace: workplaceWord(j.workplaceType ?? (j.isRemote ? "remote" : "")),
        team: j.team || j.department || "",
        url: j.jobUrl ?? "",
        posted: j.publishedAt ?? null,
        text: { description: j.descriptionHtml ?? j.descriptionPlain ?? "", excerpt: j.compensation?.compensationTierSummary ? `Compensation: ${j.compensation.compensationTierSummary}` : "" },
      }));
  }
  if (provider === "lever") {
    const d = await getJson(`https://api.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`);
    if (!Array.isArray(d)) return null;
    return d.map((j) => {
      const c = j.categories ?? {};
      const all = Array.isArray(c.allLocations) ? c.allLocations : [];
      const range = j.salaryRange ?? null;
      const yearly = range && /year|annual/i.test(range.interval ?? "");
      return {
        jobId: String(j.id),
        title: j.text ?? "",
        location: [...new Set([c.location, ...all].filter(Boolean))].join("; "),
        workplace: workplaceWord(j.workplaceType),
        team: c.team || c.department || "",
        url: j.hostedUrl ?? "",
        posted: j.createdAt ? new Date(j.createdAt).toISOString() : null,
        text: {
          description: j.description ?? j.descriptionPlain ?? "",
          excerpt: (j.lists ?? []).map((l) => `${l.text}\n${l.content}`).join("\n"),
          salary_min: yearly ? (range.min ?? null) : null,
          salary_max: yearly ? (range.max ?? null) : null,
          currency: yearly ? (range.currency ?? null) : null,
        },
      };
    });
  }
  if (provider === "smartrecruiters") {
    const out = [];
    for (let offset = 0; offset < 1500; offset += 100) {
      const d = await getJson(`https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(slug)}/postings?limit=100&offset=${offset}`);
      if (!Array.isArray(d?.content)) return offset ? out : null;
      for (const j of d.content) {
        const l = j.location ?? {};
        out.push({
          jobId: String(j.id),
          title: j.name ?? "",
          location: [l.city, l.region, l.country === "us" ? "United States" : l.country].filter(Boolean).join(", "),
          workplace: l.remote ? "Remote" : l.hybrid ? "Hybrid" : "Not stated",
          team: j.department?.label ?? j.function?.label ?? "",
          url: `https://jobs.smartrecruiters.com/${slug}/${j.id}`,
          posted: j.releasedDate ?? null,
          text: null,
        });
      }
      if (d.content.length < 100 || out.length >= (d.totalFound ?? Infinity)) break;
    }
    return out;
  }
  if (provider === "workable") {
    const d = await getJson(`https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(slug)}?details=true`);
    if (!Array.isArray(d?.jobs)) return null;
    return d.jobs.map((j) => ({
      jobId: String(j.shortcode ?? j.id),
      title: j.title ?? "",
      location: [j.city, j.state, j.country].filter(Boolean).join(", "),
      workplace: workplaceWord(j.workplace ?? (j.telecommuting ? "remote" : "")),
      team: j.department ?? "",
      url: j.url ?? "",
      posted: j.published_on ?? j.created_at ?? null,
      text: { description: j.description ?? "", excerpt: "" },
    }));
  }
  return null;
}

async function pool(items, size, worker) {
  let next = 0;
  const run = async () => {
    while (next < items.length) {
      const i = next++;
      await worker(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: size }, run));
}

/* ---------- Collect ---------- */
async function main() {
  const started = Date.now();
  const registry = JSON.parse(await fs.readFile(path.join(repo, "server/londonRegistry.json"), "utf8"));
  const companies = new Map(registry.companies.map((c) => [c.id, c]));
  const boards = [];
  const seen = new Set();
  for (const s of registry.sources) {
    if (!["greenhouse", "ashby", "lever", "smartrecruiters", "workable"].includes(s.provider)) continue;
    const key = `${s.provider}:${s.slug.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const c = companies.get(s.company_id) ?? {};
    boards.push({ provider: s.provider, slug: s.slug, company: { id: s.company_id, name: c.name ?? s.company_id, website: c.website ?? "" } });
  }
  for (const [name, site, provider, slug] of EXTRA) {
    const key = `${provider}:${slug.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if ([...companies.values()].some((c) => c.id === id)) continue;
    boards.push({ provider, slug, company: { id, name, website: `https://${site}` }, extra: true });
  }
  const fams = await families();
  const byCity = new Map(WORLD.map((c) => [c.id, []]));
  const texts = {};
  const sources = {};
  let read = 0,
    failed = 0,
    postings = 0;
  const extrasKept = [];
  await pool(boards, 8, async (b) => {
    const jobs = await readBoard(b.provider, b.slug);
    if (!jobs) {
      failed++;
      return;
    }
    read++;
    postings += jobs.length;
    if (b.extra && jobs.length) extrasKept.push(b.company.name);
    const cid = b.company.id;
    const openCo = isOpenCompany(cid);
    for (const j of jobs) {
      const posted = Date.parse(j.posted ?? "");
      if (!Number.isFinite(posted) || now - posted > FRESH_DAYS * DAY || posted > now + DAY) continue;
      const places = citiesIn(j.location);
      if (!places.length) continue;
      const rid = `w-${b.provider.slice(0, 2)}-${createHash("sha1").update(`${b.provider}:${b.slug}:${j.jobId}`).digest("hex").slice(0, 20)}`;
      const open = isOpenRole(rid, cid);
      const famTags = tagsFor(j.title, fams);
      const lvlTags = tagsFor(j.title, LEVELS);
      for (const { city, area } of places) {
        const officeId = `${cid}-${city.id}-${area.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
        const at = spread(officeId, area.at, !!area.main);
        const n = lockNumber(cid);
        byCity.get(city.id).push({
          id: openCo ? rid : mask(rid),
          title: openCo ? j.title : "Locked role",
          locked: !open,
          team: j.team || "",
          workplace: j.workplace,
          seniority: lvlTags.includes(2) ? "Senior" : "Not stated",
          scope: "city",
          where: openCo ? j.location : "",
          posted: new Date(posted).toISOString(),
          seen: null,
          url: open ? j.url : "",
          payMin: null,
          payMax: null,
          currency: null,
          families: famTags,
          level: lvlTags.sort((a, b2) => b2 - a)[0] ?? -1,
          company: openCo
            ? { id: cid, name: b.company.name, website: b.company.website, careers: b.provider === "greenhouse" ? `https://job-boards.greenhouse.io/${b.slug}` : b.provider === "ashby" ? `https://jobs.ashbyhq.com/${b.slug}` : b.provider === "lever" ? `https://jobs.lever.co/${b.slug}` : "", sponsor: null, locked: false }
            : { id: `lk-${n}-${fnv1a(`mask:${cid}`).toString(36)}`, name: `Company #${n}`, website: "", careers: "", sponsor: null, locked: true },
          office: { id: openCo ? officeId : mask(officeId), lat: +at.lat.toFixed(6), lng: +at.lng.toFixed(6), area: area.main ? null : area.name, precision: area.main ? "city" : "area" },
          source: city.id,
        });
        if (open) {
          if (j.text) texts[rid] = j.text;
          sources[rid] = { provider: b.provider, slug: b.slug, jobId: j.jobId };
        }
      }
    }
  });

  const cities = [];
  await fs.mkdir(path.join(CACHE, "text"), { recursive: true });
  for (const city of WORLD) {
    const roles = byCity.get(city.id);
    // One posting can name the same city twice ("San Francisco; Palo Alto"): keep the first.
    const unique = [...new Map(roles.map((r) => [r.id, r])).values()].sort((a, b) => Date.parse(b.posted) - Date.parse(a.posted));
    const companyCount = new Set(unique.map((r) => r.company.id)).size;
    if (unique.length < (city.min ?? MIN_ROLES) || !unique.length) continue;
    const main = city.areas.find((a) => a.main);
    cities.push({ id: city.id, label: city.label, short: city.short ?? city.label, country: city.country, region: city.region, currency: city.currency, lat: main.at[0], lng: main.at[1], zoom: city.zoom, roles: unique.length, companies: companyCount });
    const data = { city: city.id, builtAt: new Date().toISOString(), live: false, world: true, families: fams.map((f) => f.label), levels: LEVELS.map((l) => l.label), pulse: null, roles: unique.map(({ source, ...r }) => r) };
    await fs.writeFile(path.join(here, `data/snapshot-roles-${city.id}.json`), JSON.stringify(data));
  }
  await fs.writeFile(
    path.join(here, "data/world-cities.json"),
    JSON.stringify({ builtAt: new Date().toISOString(), boardsRead: read, boardsFailed: failed, postings, extras: extrasKept.sort(), cities }, null, 1),
  );
  // Employer text and where to fetch the rest: open roles only, never committed.
  for (const [id, t] of Object.entries(texts)) await fs.writeFile(path.join(CACHE, "text", `${id}.json`), JSON.stringify(t));
  await fs.writeFile(path.join(CACHE, "sources.json"), JSON.stringify(sources));
  console.log(`Read ${read} boards (${failed} did not answer), ${postings} postings, in ${Math.round((Date.now() - started) / 1000)} s.`);
  console.log(`Extra employers with boards: ${extrasKept.length} of ${EXTRA.length}.`);
  for (const c of cities) console.log(`  ${c.label.padEnd(24)} ${String(c.roles).padStart(5)} roles at ${c.companies} companies`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main();
