// Remote roles can be open to a region or the whole world. These bits say which, and the table says
// which countries each public "from this country" list covers.
export const WORLD = 1, EUROPE = 2, AFRICA = 4, MIDDLE_EAST = 8, ASIA = 16, LATIN = 32, NORTH = 64;
/** Where the bits sit in a role's flags. */
export const REACH_SHIFT = 19;
/** Stand-ins for a country, for remote roles that name none. They have no page and no filter of their own. */
export const ACROSS_EUROPE = "EU", ANYWHERE = "ZZ";
export const STAND_INS: Record<string, [slug: string, name: string]> = { [ACROSS_EUROPE]: ["across-europe", "Europe"], [ANYWHERE]: ["no-country", "No country stated"] };
export const isLand = (code: string) => !Object.hasOwn(STAND_INS, code);
const euro = new Set(["DE", "NL", "IE", "FR", "ES", "PT", "IT", "AT", "BE", "FI", "GR", "LU", "EE", "LV", "LT", "SK", "SI", "HR", "CY", "MT", "BG"]);
/** The currency people in a country are paid in, as the index numbers them. Pay in another one says little about its market. */
export const currencyOf = (code: string) => ({ GB: 1, US: 3, CH: 4 } as Record<string, number>)[code] ?? (euro.has(code) ? 2 : 0);

export interface Home { code: string; name: string; /** Regions that include it, besides the whole world. */ in: number }
/** Countries whose people look for remote work from home. "Europe" and "EU" both cover the European Union, so only its
 *  members are here: a role open to the EU says nothing about the United Kingdom or Switzerland. "South America" and
 *  "Latin America" share a bit, so Central America is left out, apart from Mexico. */
export const HOMES: Record<string, Home> = Object.fromEntries((
  [["IN", "India", ASIA], ["PK", "Pakistan", ASIA], ["BD", "Bangladesh", ASIA], ["PH", "Philippines", ASIA], ["ID", "Indonesia", ASIA], ["VN", "Vietnam", ASIA], ["MY", "Malaysia", ASIA], ["SG", "Singapore", ASIA], ["AU", "Australia", ASIA], ["NZ", "New Zealand", ASIA], ["LK", "Sri Lanka", ASIA], ["NP", "Nepal", ASIA], ["TH", "Thailand", ASIA], ["JP", "Japan", ASIA], ["KR", "South Korea", ASIA], ["TW", "Taiwan", ASIA],
    ["NG", "Nigeria", AFRICA], ["KE", "Kenya", AFRICA], ["EG", "Egypt", AFRICA | MIDDLE_EAST], ["ZA", "South Africa", AFRICA], ["GH", "Ghana", AFRICA], ["MA", "Morocco", AFRICA], ["UG", "Uganda", AFRICA], ["TN", "Tunisia", AFRICA | MIDDLE_EAST], ["ET", "Ethiopia", AFRICA], ["TZ", "Tanzania", AFRICA], ["RW", "Rwanda", AFRICA],
    ["AE", "United Arab Emirates", MIDDLE_EAST], ["SA", "Saudi Arabia", MIDDLE_EAST], ["QA", "Qatar", MIDDLE_EAST], ["JO", "Jordan", MIDDLE_EAST], ["IL", "Israel", MIDDLE_EAST],
    ["BR", "Brazil", LATIN], ["MX", "Mexico", LATIN], ["AR", "Argentina", LATIN], ["CO", "Colombia", LATIN], ["CL", "Chile", LATIN], ["PE", "Peru", LATIN], ["UY", "Uruguay", LATIN], ["EC", "Ecuador", LATIN], ["CA", "Canada", NORTH],
    ["DE", "Germany", EUROPE], ["FR", "France", EUROPE], ["ES", "Spain", EUROPE], ["PT", "Portugal", EUROPE], ["IT", "Italy", EUROPE], ["GR", "Greece", EUROPE], ["PL", "Poland", EUROPE], ["RO", "Romania", EUROPE], ["BG", "Bulgaria", EUROPE], ["HU", "Hungary", EUROPE], ["CZ", "Czechia", EUROPE], ["SK", "Slovakia", EUROPE], ["SI", "Slovenia", EUROPE], ["HR", "Croatia", EUROPE],
    ["NL", "Netherlands", EUROPE], ["BE", "Belgium", EUROPE], ["LU", "Luxembourg", EUROPE], ["IE", "Ireland", EUROPE], ["AT", "Austria", EUROPE], ["DK", "Denmark", EUROPE], ["SE", "Sweden", EUROPE], ["FI", "Finland", EUROPE], ["EE", "Estonia", EUROPE], ["LV", "Latvia", EUROPE], ["LT", "Lithuania", EUROPE], ["CY", "Cyprus", EUROPE], ["MT", "Malta", EUROPE]] as [string, string, number][]
).map(([code, name, at]) => [name.toLowerCase().replaceAll(" ", "-"), { code, name, in: at }]));
