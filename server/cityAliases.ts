// Other names listings use for a city (7 December 2026, global expansion to the founder's nine
// countries: the UK, Ireland, Germany, the Netherlands, Spain, Portugal, Croatia, the United States
// and India). A board read for Bengaluru says "Bangalore"; one read for Munich says "München".
// Keyed by city id (ezjobs.cities.id). Migration 043 seeds the same names into
// ezjobs.cities.aliases so the admin portal finds boards that hire there; cityAliases.test.ts keeps
// the two in step.
//
// Never add a name that is also a common place elsewhere in the same country without a guard:
// "Cambridge" stays with the UK city only, "Bellevue" and "Irving" are left out, and "San Jose"
// is left out because of Costa Rica.
export const CITY_ALIASES: Record<string, readonly string[]> = {
  "new-york": ["New York City", "NYC", "Manhattan", "Brooklyn"],
  "san-francisco": ["Bay Area", "SF Bay Area", "Palo Alto", "Menlo Park", "Mountain View", "Sunnyvale", "San Mateo", "Redwood City", "Oakland"],
  "washington-dc": ["Washington DC", "Washington D.C.", "District of Columbia"],
  "los-angeles": ["Santa Monica", "Culver City", "Manhattan Beach"],
  dallas: ["Fort Worth", "Plano"],
  phoenix: ["Scottsdale", "Tempe"],
  minneapolis: ["St. Paul", "Saint Paul"],
  "salt-lake-city": ["Lehi"],
  raleigh: ["Research Triangle Park", "Durham, NC"],
  miami: ["Fort Lauderdale"],
  bengaluru: ["Bangalore"],
  "delhi-ncr": ["Delhi", "New Delhi", "Gurugram", "Gurgaon", "Noida"],
  mumbai: ["Bombay"],
  kolkata: ["Calcutta"],
  kochi: ["Cochin"],
  chandigarh: ["Mohali"],
  munich: ["München", "Muenchen"],
  cologne: ["Köln", "Koeln"],
  dusseldorf: ["Dusseldorf", "Duesseldorf"],
  nuremberg: ["Nürnberg", "Nuernberg"],
  "the-hague": ["Den Haag"],
  lisbon: ["Lisboa"],
  porto: ["Oporto"],
  seville: ["Sevilla"],
  malaga: ["Malaga"],
};

/** Catalogue cities that share their name with a town in another country. A search that does not say
 *  which country means these, so London never counts roles in London, Ontario. */
export const CITY_HOME: Record<string, string> = {
  london: "GB", birmingham: "GB", bristol: "GB", cambridge: "GB", manchester: "GB", reading: "GB",
  dublin: "IE", amsterdam: "NL", paris: "FR", boston: "US", hyderabad: "IN", sydney: "AU",
};

/** Cities whose name is also an everyday word ("Split", "Reading"): a listing counts for them only
 *  when it also names the country ("Split, Croatia"), never "hybrid, split across offices". */
export const NEEDS_COUNTRY = new Set(["split", "reading"]);

/** Every name a listing may use for the city, its own name first. */
export function cityNames(cityId: string, name: string): string[] {
  return [name, ...(CITY_ALIASES[cityId] ?? [])];
}

/** A country's main hiring cities, biggest first: where a country-wide role ("Remote, USA",
 *  "Germany") goes when an employer's offices there are equally busy. The UK keeps London first. */
export const MAIN_CITIES: Record<string, readonly string[]> = {
  GB: ["london", "manchester", "edinburgh"],
  US: ["new-york", "san-francisco", "seattle", "chicago", "boston", "austin", "los-angeles"],
  IN: ["bengaluru", "delhi-ncr", "hyderabad", "mumbai", "pune"],
  DE: ["berlin", "munich", "hamburg"],
  NL: ["amsterdam"],
  ES: ["madrid", "barcelona"],
  PT: ["lisbon", "porto"],
  IE: ["dublin", "cork"],
  HR: ["zagreb"],
};
