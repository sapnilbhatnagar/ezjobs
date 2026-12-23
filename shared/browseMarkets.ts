// The only anonymous first pages that may be signed and served from a shared cache.
export const browseMarkets = new Map([
  ["recent", "world"],
  ["london", "london"],
  ["uk", "country:GB"],
  ["germany", "country:DE"],
  ["netherlands", "country:NL"],
]);
/** Each of them as the Job List opens, on technology, and with all industries. */
export const browseViews = new Map([...browseMarkets].flatMap(([view, city]): [string, { city: string; tech_only?: true }][] => [["tech-" + view, { city, tech_only: true }], [view, { city }]]));
/** The same link with every industry. The Directory counts all of them, so its links into the Job List and the map do too. */
export const everyIndustry = (link: string) => link + (link.includes("?") ? "&" : "?") + "industry=all";
