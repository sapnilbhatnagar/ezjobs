import { postingSnapshots, type Posting } from "./postings";
export type CityId = string;
export type Team =
  "Engineering" | "Design" | "Product" | "Marketing" | "Operations";
export type Workplace = "Hybrid" | "On-site" | "Remote" | "Not stated";
export interface Job {
  id: string;
  /** The employer's catalogue id; free access is decided per company. */
  companyId?: string;
  title: string;
  team: Team;
  workplace: Workplace;
  salary: number;
  seniority: string;
  days: number;
  /** When the employer posted it (ISO), for labels finer than whole days. */
  postedAt?: string;
  /** When EzJobs first found it (ISO). */
  firstSeenAt?: string;
  /** "country" when the role is open anywhere in the country rather than in this city. */
  locationScope?: "city" | "country" | "regional";
  posting?: Posting;
  live?: boolean;
  postedKnown?: boolean;
  salaryMin?: number | null;
  salaryMax?: number | null;
  currency?: string | null;
  status?: "open" | "closed";
}
export interface Company {
  canonicalId?: string;
  roleCount?: number;
  locationPrecision?: string;
  id: string;
  name: string;
  mark: string;
  color: string;
  ink?: string;
  city: CityId;
  lat: number;
  lng: number;
  area: string;
  industry: string;
  stage: string;
  size: string;
  description: string;
  website: string;
  /** The employer's own job board, when collected from one. */
  careersUrl?: string;
  /** The employer's entry on the Home Office register of licensed sponsors, when confirmed. */
  sponsor?: VisaSponsor;
  jobs: Job[];
}
export interface VisaSponsor {
  /** The organisation's name on the register, which may be its legal name. */
  name: string;
  town: string | null;
  /** "A", "B", "A (Premium)" or "Provisional". */
  rating: string | null;
  routes: string[];
}
export const cities: {
  id: CityId;
  label: string;
  country: string;
  lat: number;
  lng: number;
  zoom: number;
  currency: string;
}[] = [
  {
    id: "london",
    label: "London",
    country: "United Kingdom",
    lat: 51.518,
    lng: -0.111,
    zoom: 13.6,
    currency: "£",
  },
  {
    id: "san-francisco",
    label: "San Francisco",
    country: "United States",
    lat: 37.778,
    lng: -122.414,
    zoom: 13.4,
    currency: "$",
  },
  {
    id: "new-york",
    label: "New York",
    country: "United States",
    lat: 40.741,
    lng: -73.994,
    zoom: 13.2,
    currency: "$",
  },
  {
    id: "berlin",
    label: "Berlin",
    country: "Germany",
    lat: 52.521,
    lng: 13.408,
    zoom: 13.2,
    currency: "€",
  },
  {
    id: "bangalore",
    label: "Bengaluru",
    country: "India",
    lat: 12.958,
    lng: 77.622,
    zoom: 12.8,
    currency: "₹",
  },
];
// Product-review fixtures. These are fictional roles and approximate map positions,
// not a representation of these companies' current hiring or office addresses.
type Seed = [
  string,
  string,
  string,
  number,
  number,
  string,
  string,
  string,
  string,
  string,
];
const london: Seed[] = [
  [
    "Monzo",
    "m",
    "#ff796b",
    51.5214,
    -0.0835,
    "Shoreditch",
    "Fintech",
    "Growth",
    "1,000+",
    "Banking that makes life a little easier.",
  ],
  [
    "Notion",
    "N",
    "#f2f1ed",
    51.5135,
    -0.137,
    "Soho",
    "Productivity",
    "Series C",
    "500–1,000",
    "A connected workspace for your ideas, projects and teams.",
  ],
  [
    "Linear",
    "◒",
    "#7663d7",
    51.5238,
    -0.106,
    "Clerkenwell",
    "Developer tools",
    "Series C",
    "100–250",
    "The issue tracking tool built for teams that build.",
  ],
  [
    "Figma",
    "fi",
    "#252525",
    51.515,
    -0.119,
    "Covent Garden",
    "Design tools",
    "Public",
    "1,000+",
    "Make design accessible and help teams create together.",
  ],
  [
    "Wise",
    "W",
    "#a6e85d",
    51.524,
    -0.075,
    "Shoreditch",
    "Fintech",
    "Public",
    "1,000+",
    "Money without borders, for people without borders.",
  ],
  [
    "Humaans",
    "h",
    "#c3b8f5",
    51.5288,
    -0.09,
    "Hoxton",
    "People & HR",
    "Series B",
    "50–100",
    "A better foundation for the modern world of work.",
  ],
  [
    "Google",
    "G",
    "#e8effb",
    51.533,
    -0.126,
    "King’s Cross",
    "Technology",
    "Public",
    "1,000+",
    "Build helpful products for people around the world.",
  ],
  [
    "Stripe",
    "s",
    "#6655e9",
    51.511,
    -0.098,
    "City of London",
    "Fintech",
    "Growth",
    "1,000+",
    "Financial infrastructure for the internet.",
  ],
  [
    "Miro",
    "M",
    "#ffe16c",
    51.5055,
    -0.112,
    "Waterloo",
    "Collaboration",
    "Series C",
    "1,000+",
    "Bring teams together to create the next big thing.",
  ],
  [
    "Cleo",
    "c",
    "#e0ff75",
    51.519,
    -0.151,
    "Fitzrovia",
    "Fintech",
    "Series C",
    "250–500",
    "Help a generation feel better about their money.",
  ],
  [
    "Deliveroo",
    "≋",
    "#21bdb1",
    51.508,
    -0.077,
    "Tower Hill",
    "Food & delivery",
    "Public",
    "1,000+",
    "Bring the neighbourhood to your door.",
  ],
  [
    "Synthesia",
    "S",
    "#cbd5fb",
    51.517,
    -0.103,
    "Farringdon",
    "AI & video",
    "Series D",
    "250–500",
    "Make video creation simple for everyone.",
  ],
];
const otherSeeds: Record<Exclude<CityId, "london">, Seed[]> = {
  "san-francisco": [
    [
      "Notion",
      "N",
      "#f2f1ed",
      37.779,
      -122.405,
      "SoMa",
      "Productivity",
      "Series C",
      "500–1,000",
      "A connected workspace for every team.",
    ],
    [
      "Figma",
      "fi",
      "#252525",
      37.788,
      -122.397,
      "Financial District",
      "Design tools",
      "Public",
      "1,000+",
      "Help teams create better products together.",
    ],
    [
      "Linear",
      "◒",
      "#7663d7",
      37.766,
      -122.423,
      "Mission District",
      "Developer tools",
      "Series C",
      "100–250",
      "Build software with purpose.",
    ],
    [
      "Stripe",
      "s",
      "#6655e9",
      37.77,
      -122.401,
      "Mission Bay",
      "Fintech",
      "Growth",
      "1,000+",
      "Financial infrastructure for the internet.",
    ],
    [
      "Airbnb",
      "A",
      "#ff797d",
      37.773,
      -122.41,
      "SoMa",
      "Travel",
      "Public",
      "1,000+",
      "Create a world where anyone can belong anywhere.",
    ],
    [
      "Anthropic",
      "A",
      "#d6b99c",
      37.791,
      -122.411,
      "Nob Hill",
      "AI",
      "Growth",
      "1,000+",
      "Build reliable, understandable AI systems.",
    ],
  ],
  "new-york": [
    [
      "Ramp",
      "r",
      "#e1f59b",
      40.739,
      -73.989,
      "Flatiron",
      "Fintech",
      "Growth",
      "500–1,000",
      "Help businesses spend less time on spending.",
    ],
    [
      "Etsy",
      "E",
      "#f58b4b",
      40.725,
      -74.003,
      "SoHo",
      "Marketplace",
      "Public",
      "1,000+",
      "Keep commerce human.",
    ],
    [
      "Datadog",
      "D",
      "#9d83d8",
      40.752,
      -73.988,
      "Midtown",
      "Developer tools",
      "Public",
      "1,000+",
      "Bring clarity to cloud infrastructure.",
    ],
    [
      "Mercury",
      "M",
      "#c3d4f3",
      40.733,
      -74.008,
      "West Village",
      "Fintech",
      "Series C",
      "500–1,000",
      "Banking for ambitious businesses.",
    ],
    [
      "Spotify",
      "≋",
      "#80dc9a",
      40.716,
      -74.012,
      "Tribeca",
      "Music",
      "Public",
      "1,000+",
      "Unlock the potential of human creativity.",
    ],
    [
      "Squarespace",
      "S",
      "#252525",
      40.728,
      -74.005,
      "Hudson Square",
      "Design tools",
      "Growth",
      "1,000+",
      "Give every idea a beautiful home.",
    ],
  ],
  berlin: [
    [
      "N26",
      "N",
      "#b5dad3",
      52.534,
      13.403,
      "Mitte",
      "Fintech",
      "Series E",
      "1,000+",
      "The bank you will love to use.",
    ],
    [
      "Personio",
      "p",
      "#f6b79e",
      52.516,
      13.392,
      "Mitte",
      "People & HR",
      "Series E",
      "1,000+",
      "Give people teams more time for people.",
    ],
    [
      "Contentful",
      "C",
      "#f0a29b",
      52.525,
      13.418,
      "Alexanderplatz",
      "Developer tools",
      "Series F",
      "500–1,000",
      "Power the next generation of digital experiences.",
    ],
    [
      "Zalando",
      "Z",
      "#f49c50",
      52.509,
      13.434,
      "Friedrichshain",
      "Commerce",
      "Public",
      "1,000+",
      "Reimagine fashion and lifestyle online.",
    ],
    [
      "SumUp",
      "S",
      "#e4e7ee",
      52.503,
      13.411,
      "Kreuzberg",
      "Fintech",
      "Growth",
      "1,000+",
      "Help small businesses thrive.",
    ],
    [
      "Pitch",
      "P",
      "#bca9ed",
      52.535,
      13.425,
      "Prenzlauer Berg",
      "Design tools",
      "Series B",
      "100–250",
      "Better presentations, made together.",
    ],
  ],
  bangalore: [
    [
      "Razorpay",
      "R",
      "#9fbffe",
      12.934,
      77.615,
      "Koramangala",
      "Fintech",
      "Series F",
      "1,000+",
      "Power the financial backbone of Indian businesses.",
    ],
    [
      "Swiggy",
      "S",
      "#ffb068",
      12.948,
      77.625,
      "Koramangala",
      "Food & delivery",
      "Public",
      "1,000+",
      "Deliver convenience, every day.",
    ],
    [
      "CRED",
      "C",
      "#dfddd6",
      12.972,
      77.641,
      "Indiranagar",
      "Fintech",
      "Series G",
      "500–1,000",
      "Reward good financial habits.",
    ],
    [
      "Postman",
      "P",
      "#ffab8b",
      12.965,
      77.603,
      "Richmond Town",
      "Developer tools",
      "Series D",
      "500–1,000",
      "Build an API-first world.",
    ],
    [
      "Meesho",
      "m",
      "#f2a2dc",
      12.939,
      77.635,
      "HSR Layout",
      "Commerce",
      "Growth",
      "1,000+",
      "Make internet commerce accessible to everyone.",
    ],
    [
      "Zerodha",
      "Z",
      "#8fb9ed",
      12.945,
      77.591,
      "JP Nagar",
      "Fintech",
      "Bootstrapped",
      "1,000+",
      "Help people make better investment decisions.",
    ],
  ],
};
const titles: Record<Team, string[]> = {
  Engineering: [
    "Senior Frontend Engineer",
    "Full Stack Engineer",
    "Staff Software Engineer",
  ],
  Design: ["Senior Product Designer", "Brand Designer", "Product Designer"],
  Product: ["Senior Product Manager", "Product Manager"],
  Marketing: ["Growth Marketing Manager", "Content Strategist"],
  Operations: ["People Partner", "Strategy & Operations"],
};
function makeCompany(seed: Seed, city: CityId, i: number): Company {
  const [
    name,
    mark,
    color,
    lat,
    lng,
    area,
    industry,
    stage,
    size,
    description,
  ] = seed;
  const id = `${city}-${name.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
  const teams = Object.keys(titles) as Team[];
  const jobs: Job[] = Array.from({ length: 3 + (i % 4) }, (_, j) => {
    const team = teams[(j + i) % teams.length];
    return {
      id: `${id}-${j}`,
      title: titles[team][(i + j) % titles[team].length],
      team,
      workplace: (["Hybrid", "On-site", "Remote"] as Workplace[])[(i + j) % 3],
      salary:
        city === "bangalore" ? 20 + ((i + j) % 5) * 8 : 65 + ((i + j) % 6) * 15,
      seniority: j % 3 === 0 ? "Senior" : "Mid-level",
      days: 1 + ((i + j) % 12),
    };
  });
  if (city === "london" && postingSnapshots[name]) {
    postingSnapshots[name].forEach((posting, index) => {
      if (jobs[index])
        jobs[index] = {
          ...jobs[index],
          title: posting.title,
          team: posting.team,
          workplace: /hybrid/i.test(posting.location)
            ? "Hybrid"
            : /remote/i.test(posting.location)
              ? "Remote"
              : "On-site",
          salary: posting.salaryMin || 0,
          posting,
        };
    });
  }
  const domains: Record<string, string> = {
    Monzo: "monzo.com",
    Notion: "notion.com",
    Linear: "linear.app",
    Figma: "figma.com",
    Wise: "wise.com",
    Humaans: "humaans.io",
    Google: "google.com",
    Stripe: "stripe.com",
    Miro: "miro.com",
    Cleo: "web.meetcleo.com",
    Deliveroo: "deliveroo.co.uk",
    Synthesia: "synthesia.io",
    Airbnb: "airbnb.com",
    Anthropic: "anthropic.com",
    Ramp: "ramp.com",
    Etsy: "etsy.com",
    Datadog: "datadoghq.com",
    Mercury: "mercury.com",
    Spotify: "spotify.com",
    Squarespace: "squarespace.com",
    N26: "n26.com",
    Personio: "personio.com",
    Contentful: "contentful.com",
    Zalando: "zalando.com",
    SumUp: "sumup.com",
    Pitch: "pitch.com",
    Razorpay: "razorpay.com",
    Swiggy: "swiggy.com",
    CRED: "cred.club",
    Postman: "postman.com",
    Meesho: "meesho.com",
    Zerodha: "zerodha.com",
  };
  return {
    id,
    name,
    mark,
    color,
    ink: ["#252525", "#6655e9", "#7663d7"].includes(color) ? "#fff" : undefined,
    lat,
    lng,
    area,
    industry,
    stage,
    size,
    description,
    city,
    jobs,
    website: `https://${domains[name]}`,
  };
}
export const companies: Company[] = [
  ...london.map((s, i) => makeCompany(s, "london", i)),
  ...Object.entries(otherSeeds).flatMap(([city, seeds]) =>
    seeds.map((s, i) => makeCompany(s, city as CityId, i)),
  ),
];
// Bundled Tracker examples never need a live catalogue lookup.
export const exampleJobIds = new Set(companies.flatMap(company => company.jobs.map(job => job.id)));
/** UK-wide roles are listed at the London office; say so rather than imply a London desk. */
const COUNTRY_SHORT: Record<string, string> = { "United Kingdom": "UK", "United States": "US" };
// Live cities and their countries (7 December 2026: cities in nine countries), learnt from the
// public city list, so a US-wide role is never called UK-wide because its city is new.
const liveCities = new Map<string, { label: string; country: string }>();
export function rememberCities(list: { id: string; label: string; country: string }[]) {
  for (const c of list) liveCities.set(c.id, { label: c.label, country: c.country });
}
/** The country a city is in, from the live city list or the bundled one. */
export const cityCountry = (cityId: CityId) => liveCities.get(cityId)?.country ?? cities.find((c) => c.id === cityId)?.country;
export const cityLabel = (cityId: CityId) => liveCities.get(cityId)?.label ?? cities.find((c) => c.id === cityId)?.label ?? cityId;
/** Where a role is open. A role offered across the whole country says so, rather than the city. */
export function workplaceLabel(job: Job, cityId: CityId): string | null {
  const where = job.posting?.location ?? "";
  const country = liveCities.get(cityId)?.country ?? cities.find((c) => c.id === cityId)?.country ?? "United Kingdom";
  const short = COUNTRY_SHORT[country] ?? country;
  const label = cityLabel(cityId);
  const countryWide =
    job.locationScope === "country" ||
    // Roles collected before the scope was stored: no mention of the city at all.
    (!job.locationScope && job.live && where && !where.toLowerCase().includes(label.toLowerCase()));
  if (countryWide) return job.workplace === "Remote" ? `Remote (${short})` : `${short}-wide`;
  return job.workplace !== "Not stated" ? job.workplace : null;
}
export function salaryLabel(job: Job, cityId: CityId) {
  if (job.live) {
    const symbol =
      job.currency === "GBP"
        ? "£"
        : job.currency === "USD"
          ? "$"
          : job.currency === "EUR"
            ? "€"
            : job.currency
              ? `${job.currency} `
              : "";
    const amount = (value: number) =>
      new Intl.NumberFormat("en-GB", {
        maximumFractionDigits: 1,
        notation: "compact",
      }).format(value);
    if (job.salaryMin != null && job.salaryMax != null)
      return job.salaryMin === job.salaryMax
        ? `${symbol}${amount(job.salaryMin)}`
        : `${symbol}${amount(job.salaryMin)}–${amount(job.salaryMax)}`;
    if (job.salaryMin != null) return `From ${symbol}${amount(job.salaryMin)}`;
    if (job.salaryMax != null) return `Up to ${symbol}${amount(job.salaryMax)}`;
    return "Not listed";
  }
  const currency = cities.find((c) => c.id === cityId)?.currency ?? "";
  if (job.posting)
    return job.posting.salaryMin
      ? `${currency}${job.posting.salaryMin}–${job.posting.salaryMax}k`
      : "Not listed";
  return cityId === "bangalore"
    ? `${currency}${job.salary}–${job.salary + 10}L`
    : `${currency}${job.salary}–${job.salary + 25}k`;
}
