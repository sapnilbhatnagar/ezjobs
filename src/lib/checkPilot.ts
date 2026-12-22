// A CDN response replays the original snapshot header. Edge status takes precedence.
function delivery(headers: Headers) {
  const edge = headers.get("x-vercel-cache");
  if (edge === "HIT" || edge === "STALE") return edge === "HIT" ? "Edge cache" : "Stale edge";
  const snapshot = headers.get("x-ezjobs-snapshot");
  if (snapshot === "fallback") return "Fallback";
  if (edge !== "MISS" && edge !== "BYPASS") return "Unknown";
  if (snapshot === "cold") return "Cold read";
  if (snapshot === "warm") return "Warm snapshot";
  if (snapshot === "shared") return "Shared read";
  return "Unknown";
}

// Check the same public pages an administrator can open in this browser.
export async function checkPage(path: string, signal: AbortSignal) {
  const url = "https://www.ezjobs.company" + path;
  try {
    const response = await fetch(path, { credentials: "omit", redirect: "error", signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]) });
    const html = await response.text();
    const title = html.match(/<title>([^<]+)<\/title>/i)?.[1] ?? "";
    const count = title.match(/^([\d,]+) /);
    const ok = response.ok && html.includes(`rel="canonical" href="${url}"`) &&
      !!count && html.includes('href="/job/') && !/name="robots" content="noindex/.test(html);
    return { path, delivery: delivery(response.headers), status: response.status, roles: ok ? Number(count![1].replaceAll(",", "")) : null };
  } catch {
    return { path, delivery: "Unknown", status: null, roles: null };
  }
}
