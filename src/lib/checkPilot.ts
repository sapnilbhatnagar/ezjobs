// Check the same public pages an administrator can open in this browser.
export async function checkPage(path: string, signal: AbortSignal) {
  const url = "https://www.ezjobs.company" + path;
  try {
    const response = await fetch(path, { credentials: "omit", redirect: "error", signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]) });
    const html = await response.text();
    const title = html.match(/<title>([^<]+)<\/title>/i)?.[1] ?? "";
    const count = title.match(/^(\d+) /);
    const ok = response.ok && html.includes(`rel="canonical" href="${url}"`) &&
      !!count && html.includes('href="/job/') && !/name="robots" content="noindex/.test(html);
    return { path, status: response.status, roles: ok ? Number(count![1]) : null };
  } catch {
    return { path, status: null, roles: null };
  }
}
