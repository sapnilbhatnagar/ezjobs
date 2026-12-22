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
type BoardKind = "ashby" | "lever" | "greenhouse" | "bamboohr";
const BOARDS: [BoardKind, RegExp][] = [
  ["ashby", /^jobs\.ashbyhq\.com$/],
  ["lever", /^jobs\.(?:eu\.)?lever\.co$/],
  ["greenhouse", /^(?:job-boards|boards)(?:\.eu)?\.greenhouse\.io$/],
  ["bamboohr", /^[a-z0-9][a-z0-9-]{0,62}\.bamboohr\.com$/],
];
// Lever now serves logos from regional buckets (lever-client-logos.s3.us-west-2.amazonaws.com).
const IMAGE_HOSTS = [/^app\.ashbyhq\.com$/, /^lever-client-logos\.s3(?:\.[a-z0-9-]+)?\.amazonaws\.com$/, /^[a-z0-9-]+\.cdn\.greenhouse\.io$/, /^[a-z0-9-]+\.bamboohr\.com$/];
const NOT_A_COMPANY_SITE = /(^|\.)(greenhouse\.io|linkedin\.com|twitter\.com|x\.com|facebook\.com|instagram\.com|glassdoor\.[a-z.]+|youtube\.com|google\.com|bit\.ly)$/;

export interface Board {
  kind: BoardKind;
  token: string;
  /** Lever keeps European employers on their own host. */
  host: string;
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
  // BambooHR gives each employer a subdomain. The others give it a path.
  const token = kind === "bamboohr" ? url.hostname.toLowerCase().split(".")[0] : url.pathname.split("/").filter(Boolean)[0] ?? "";
  return kind && /^[A-Za-z0-9._-]{1,80}$/.test(token) ? { kind, token, host: url.hostname.toLowerCase() } : null;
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
  return new TextDecoder().decode(await readBytes(res, 2_000_000));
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
    if (board.kind === "bamboohr") {
      const image = (JSON.parse(await textOf(`https://${token}.bamboohr.com/careers/company-info`)) as { result?: { logoUrl?: string } }).result?.logoUrl;
      return image && imageAllowed(image) ? { image } : {};
    }
    if (board.kind === "lever") {
      const html = await textOf(`https://${board.host}/${token}`);
      const image = /<img[^>]+alt="[^"]*logo"[^>]+src="(https:[^"]+)"/i.exec(html)?.[1];
      return image && imageAllowed(image) ? { image } : {};
    }
    const html = await textOf(`https://job-boards.greenhouse.io/${token}`).catch(() => "");
    const image = /"logo":\{"href":[^,]*,"url":"(https:[^"]+)"/.exec(html)?.[1];
    if (image && imageAllowed(image)) return { image };
    // The board has no logo: the company's own site, from where its jobs live, or links in its description.
    const urls: string[] = [];
    const jobs = await textOf(`https://boards-api.greenhouse.io/v1/boards/${token}/jobs`)
      .then((text) => JSON.parse(text) as { jobs?: { absolute_url?: string }[] })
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

function imageType(bytes: Uint8Array) {
  if (bytes.length < 12) return null;
  const head = String.fromCharCode(...bytes.subarray(0, 12));
  if (head.startsWith("\x89PNG\r\n\x1a\n")) return "image/png";
  if (head.startsWith("\xff\xd8\xff")) return "image/jpeg";
  if (/^GIF8[79]a/.test(head)) return "image/gif";
  if (head.startsWith("RIFF") && head.endsWith("WEBP")) return "image/webp";
  if (head.startsWith("\0\0\x01\0")) return "image/x-icon";
  return null;
}

async function readBytes(response: Response, limit: number) {
  if (!response.ok || !response.body || Number(response.headers.get("content-length")) > limit) {
    await response.body?.cancel();
    throw Error("unavailable_asset");
  }
  const reader = response.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw Error("oversize_asset");
    }
    parts.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.length;
  }
  return bytes;
}

// Shared by the Worker and origin fallback. Never trust a content-type or
// return SVG/HTML, and don't read an unlimited response into either runtime.
export async function getLogo(query: URLSearchParams) {
  const boardParam = query.get("board");
  const input = query.get("domain") ?? "";
  let sources: string[];
  if (boardParam !== null) {
    const board = boardParam.length <= 300 && parseBoard(boardParam);
    if (!board) return null;
    const found = await resolveBoard(board);
    sources = found.image ? [found.image] : found.domain ? logoSources(found.domain) : [];
  } else {
    const domain = input.length <= 253 && logoDomain(input);
    if (!domain) return null;
    sources = logoSources(domain);
  }
  for (const source of sources) {
    try {
      const upstream = await fetch(source, { signal: AbortSignal.timeout(4000), redirect: "follow" });
      const bytes = await readBytes(upstream, LOGO_MAX_BYTES);
      const type = imageType(bytes);
      if (type) return { bytes, type };
    } catch {
      // Try the remaining approved icon service.
    }
  }
  return false;
}
export const logoCache = "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000";
