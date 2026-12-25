// Countries EzJobs can read roles for (10 November 2026; Croatia added 7 December 2026). A city can be added in any of these:
// the words decide when a listing names the country (so "Remote, Germany" is country-wide and
// "Manchester, NH" is not Manchester), and the time zone and currency are a new city's defaults.
// To cover another country, add it here; nothing else needs to change.
export interface Country {
  name: string;
  /** How listings name the country or its regions. Never bare two-letter codes that are also words. */
  words: RegExp;
  timezone: string;
  currency: string;
}

export const COUNTRIES: Record<string, Country> = {
  GB: {
    name: "United Kingdom",
    words: /\b(?:united kingdom|great britain|britain|england|scotland|wales|northern ireland|u\.\s?k|uk|gb)\b/i,
    timezone: "Europe/London",
    currency: "GBP",
  },
  IE: { name: "Ireland", words: /\b(?:republic of ireland|ireland|eire|éire)\b/i, timezone: "Europe/Dublin", currency: "EUR" },
  US: {
    name: "United States",
    words: /\b(?:united states(?: of america)?|usa|u\.\s?s(?:\.\s?a)?|us)\b/i,
    timezone: "America/New_York",
    currency: "USD",
  },
  CA: {
    name: "Canada",
    words: /\b(?:canada|ontario|quebec|québec|british columbia|alberta)\b|,\s*(?:ON(?![ -]site\b)|QC|BC|AB)\b/i,
    timezone: "America/Toronto",
    currency: "CAD",
  },
  AU: {
    name: "Australia",
    words: /\b(?:australia|new south wales)\b|,\s*NSW\b/i,
    timezone: "Australia/Sydney",
    currency: "AUD",
  },
  NZ: { name: "New Zealand", words: /\bnew zealand\b/i, timezone: "Pacific/Auckland", currency: "NZD" },
  IN: { name: "India", words: /\bindia\b/i, timezone: "Asia/Kolkata", currency: "INR" },
  SG: { name: "Singapore", words: /\bsingapore\b/i, timezone: "Asia/Singapore", currency: "SGD" },
  ZA: { name: "South Africa", words: /\bsouth africa\b|,\s*ZA\b/i, timezone: "Africa/Johannesburg", currency: "ZAR" },
  DE: { name: "Germany", words: /\b(?:germany|deutschland)\b/i, timezone: "Europe/Berlin", currency: "EUR" },
  FR: { name: "France", words: /\bfrance\b/i, timezone: "Europe/Paris", currency: "EUR" },
  ES: { name: "Spain", words: /\b(?:spain|españa)\b/i, timezone: "Europe/Madrid", currency: "EUR" },
  PT: { name: "Portugal", words: /\bportugal\b/i, timezone: "Europe/Lisbon", currency: "EUR" },
  NL: { name: "Netherlands", words: /\b(?:the netherlands|netherlands|nederland|holland)\b/i, timezone: "Europe/Amsterdam", currency: "EUR" },
  BE: { name: "Belgium", words: /\b(?:belgium|belgië|belgique)\b/i, timezone: "Europe/Brussels", currency: "EUR" },
  SE: { name: "Sweden", words: /\b(?:sweden|sverige)\b/i, timezone: "Europe/Stockholm", currency: "SEK" },
  DK: { name: "Denmark", words: /\b(?:denmark|danmark)\b/i, timezone: "Europe/Copenhagen", currency: "DKK" },
  NO: { name: "Norway", words: /\b(?:norway|norge)\b/i, timezone: "Europe/Oslo", currency: "NOK" },
  FI: { name: "Finland", words: /\b(?:finland|suomi)\b/i, timezone: "Europe/Helsinki", currency: "EUR" },
  PL: { name: "Poland", words: /\b(?:poland|polska)\b/i, timezone: "Europe/Warsaw", currency: "PLN" },
  // Never ", HR": in listings it means human resources far more often than Croatia.
  HR: { name: "Croatia", words: /\b(?:croatia|hrvatska)\b/i, timezone: "Europe/Zagreb", currency: "EUR" },
  IT: { name: "Italy", words: /\b(?:italy|italia)\b/i, timezone: "Europe/Rome", currency: "EUR" },
  CH: { name: "Switzerland", words: /\b(?:switzerland|schweiz|suisse)\b/i, timezone: "Europe/Zurich", currency: "CHF" },
  AT: { name: "Austria", words: /\b(?:austria|österreich)\b/i, timezone: "Europe/Vienna", currency: "EUR" },
  IL: { name: "Israel", words: /\bisrael\b/i, timezone: "Asia/Jerusalem", currency: "ILS" },
  JP: { name: "Japan", words: /\bjapan\b/i, timezone: "Asia/Tokyo", currency: "JPY" },
  CN: { name: "China", words: /\bchina\b/i, timezone: "Asia/Shanghai", currency: "CNY" },
  BR: { name: "Brazil", words: /\b(?:brazil|brasil)\b/i, timezone: "America/Sao_Paulo", currency: "BRL" },
  MX: { name: "Mexico", words: /(?<!\bnew[ -])\b(?:mexico|méxico)\b/i, timezone: "America/Mexico_City", currency: "MXN" },
  AE: { name: "United Arab Emirates", words: /\b(?:united arab emirates|u\.a\.e|uae)\b/i, timezone: "Asia/Dubai", currency: "AED" },
};

export const US_STATE =
  /,\s*(?:AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC)\b|\b(?:alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|west virginia|wisconsin|wyoming)\b/i;

/** A listing part that names somewhere outside the place's country. Northern Ireland is part of
 *  the UK, not Ireland; "Berlin, DE" is Germany, not Delaware. */
export function abroad(part: string, country: string) {
  let text = part.replace(/\bnorthern ireland\b/gi, country === "GB" ? "united kingdom" : "northern-ireland-uk");
  // The place's own country code after a comma is not a US state.
  if (/^[A-Z]{2}$/.test(country) && country !== "US") text = text.replace(new RegExp(`,\\s*${country}\\b`, "g"), ", ");
  if (country !== "US" && (US_STATE.test(text) || COUNTRIES.US.words.test(text.replace(/\bus\b(?=\s*time)/gi, "")))) return true;
  return Object.entries(COUNTRIES).some(([code, c]) => code !== country && code !== "US" && c.words.test(text));
}
