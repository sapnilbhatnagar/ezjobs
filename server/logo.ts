// Company logos for the map and cards (user request 19 October 2026: real marks
// rather than A, B, C, D). The only input is a company's public website host,
// and the only outbound requests go to two fixed icon services, so a domain can
// never steer the server towards an internal address.

const HOST = /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

/** The bare host a logo is looked up by, or null when the website is unusable. */
export function logoDomain(website: string): string | null {
  const raw = website.trim();
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  return HOST.test(host) ? host : null;
}

/** Icon services, best quality first. */
export function logoSources(domain: string): string[] {
  return [
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`,
    `https://icons.duckduckgo.com/ip3/${encodeURIComponent(domain)}.ico`,
  ];
}

/** Large wordmarks are still small enough; anything bigger is not a logo. */
export const LOGO_MAX_BYTES = 1_500_000;

// Many employers list their job board as their website (Greenhouse, Ashby,
// Lever). The board itself names the company's logo or real site, so it is
// read from there. Only these boards and their own image hosts are fetched.
type BoardKind = "ashby" | "lever" | "greenhouse";
const BOARDS: [BoardKind, RegExp][] = [
  ["ashby", /^jobs\.ashbyhq\.com$/],
  ["lever", /^jobs\.(?:eu\.)?lever\.co$/],
  ["greenhouse", /^(?:job-boards|boards)(?:\.eu)?\.greenhouse\.io$/],
];
// Lever now serves logos from regional buckets (lever-client-logos.s3.us-west-2.amazonaws.com).
const IMAGE_HOSTS = [/^app\.ashbyhq\.com$/, /^lever-client-logos\.s3(?:\.[a-z0-9-]+)?\.amazonaws\.com$/, /^[a-z0-9-]+\.cdn\.greenhouse\.io$/];
const NOT_A_COMPANY_SITE = /(^|\.)(greenhouse\.io|linkedin\.com|twitter\.com|x\.com|facebook\.com|instagram\.com|glassdoor\.[a-z.]+|youtube\.com|google\.com|bit\.ly)$/;

export interface Board {
  kind: BoardKind;
  token: string;
}
export function parseBoard(website: string): Board | null {
  let url: URL;
  try {
    url = new URL(website);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const kind = BOARDS.find(([, host]) => host.test(url.hostname.toLowerCase()))?.[0];
  const token = url.pathname.split("/").filter(Boolean)[0] ?? "";
  return kind && /^[A-Za-z0-9._-]{1,80}$/.test(token) ? { kind, token } : null;
}
const imageAllowed = (src: string) => {
  try {
    const url = new URL(src);
    return url.protocol === "https:" && IMAGE_HOSTS.some((host) => host.test(url.hostname));
  } catch {
    return false;
  }
};
const textOf = async (url: string) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
  if (!res.ok) throw Error("board_unavailable");
  return (await res.text()).slice(0, 2_000_000);
};

/** A board's logo image URL (on an allowed image host), or the company's own domain. */
export async function resolveBoard(board: Board): Promise<{ image?: string; domain?: string }> {
  const token = encodeURIComponent(board.token);
  try {
    if (board.kind === "ashby") {
      const html = await textOf(`https://jobs.ashbyhq.com/${token}`);
      const image = /"logoSquareImageUrl":"(https:[^"]+)"/.exec(html)?.[1]?.replace(/\\u002F/g, "/");
      if (image && imageAllowed(image)) return { image };
      // Boards without a square logo still name the company's own site, whose icon is square.
      const site = /"publicWebsite":"(https?:[^"]+)"/.exec(html)?.[1]?.replace(/\\u002F/g, "/");
      const domain = site ? logoDomain(site) : null;
      return domain && !NOT_A_COMPANY_SITE.test(domain) ? { domain } : {};
    }
    if (board.kind === "lever") {
      const html = await textOf(`https://jobs.lever.co/${token}`);
      const image = /<img[^>]+alt="[^"]*logo"[^>]+src="(https:[^"]+)"/i.exec(html)?.[1];
      return image && imageAllowed(image) ? { image } : {};
    }
    const html = await textOf(`https://job-boards.greenhouse.io/${token}`).catch(() => "");
    const image = /"logo":\{"href":[^,]*,"url":"(https:[^"]+)"/.exec(html)?.[1];
    if (image && imageAllowed(image)) return { image };
    // The board has no logo: the company's own site, from where its jobs live, or links in its description.
    const urls: string[] = [];
    const jobs = await fetch(`https://boards-api.greenhouse.io/v1/boards/${token}/jobs`, { signal: AbortSignal.timeout(4000) })
      .then((r) => (r.ok ? (r.json() as Promise<{ jobs?: { absolute_url?: string }[] }>) : { jobs: [] }))
      .catch(() => ({ jobs: [] as { absolute_url?: string }[] }));
    for (const job of jobs.jobs ?? []) if (job.absolute_url) urls.push(job.absolute_url);
    if (!urls.some((u) => !NOT_A_COMPANY_SITE.test(logoDomain(u) ?? "greenhouse.io"))) {
      const about = await textOf(`https://boards-api.greenhouse.io/v1/boards/${token}`).catch(() => "");
      urls.push(...(about.match(/https?:\/\/[A-Za-z0-9.-]+/g) ?? []));
    }
    const counts = new Map<string, number>();
    for (const u of urls) {
      const domain = logoDomain(u);
      if (domain && !NOT_A_COMPANY_SITE.test(domain)) counts.set(domain, (counts.get(domain) ?? 0) + 1);
    }
    const domain = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    return domain ? { domain } : {};
  } catch {
    return {};
  }
}
