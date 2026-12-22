import { decodeXml } from "../../server/atsAdapters.ts";

/** Ashby and Lever feeds do not name the employer. The title of the board's public page does. */
export async function employerPage(provider: string, slug: string) {
  const url = provider === "lever" ? `https://jobs.${slug.startsWith("eu/") ? "eu." : ""}lever.co/${slug.replace(/^eu\//, "")}` : `https://jobs.ashbyhq.com/${slug}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(12000), headers: { "User-Agent": "EzJobs/1.0 (employer catalogue)" } });
  if (!r.ok) { await r.body?.cancel(); return ""; }
  const html = (await r.text()).slice(0, 200000);
  return decodeXml(/<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] ?? "").trim();
}
