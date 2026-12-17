// Warm just the public directory index on intent. Share pending requests with
// the click and never reuse a failed response or cache individual job pages.
let index: { time: number; html: Promise<string> } | undefined;
export function directoryPage(path: string, signal?: AbortSignal) {
  const now = Date.now();
  if (path === "/jobs" && index && now - index.time < 30000) return index.html;
  const html = fetch(path, {
    signal: path === "/jobs" ? AbortSignal.timeout(20000) : signal,
  }).then(async (response) => {
    if (response.redirected) throw Error();
    if (!response.ok && index?.html === html) index = undefined;
    return response.text();
  });
  if (path === "/jobs") {
    index = { time: now, html };
    void html.catch(() => {
      if (index?.html === html) index = undefined;
    });
  }
  return html;
}

export function warmDirectory() {
  if (location.pathname !== "/jobs") void directoryPage("/jobs");
}
