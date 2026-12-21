// Operator-only review aid. The live catalogue never fetches these pages.
// Custom domains and embedded forms always need a separate manual check.
import { postingPath, stripHtml } from "../../server/atsAdapters.ts";
import type { WorldRole } from "../../server/worldIndex.ts";
import { regionalBoard } from "./bulkFeeds.ts";

type Role = Pick<WorldRole, "id" | "title" | "url">;
const normal = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

export async function checkApplication(
  board: string,
  role: Role,
  read = fetch,
) {
  const signal = AbortSignal.timeout(12000);
  try {
    const [provider, slug, extra] = board.split(":");
    if (extra !== undefined || !slug || !regionalBoard(provider, slug))
      return "manual_destination";
    let url = new URL(role.url);
    for (let i = 0; i < 4; i++) {
      const kind = postingPath(provider, slug, role.id, url);
      if (!kind) return "manual_destination";
      const r = await read(url, { redirect: "manual", signal });
      if (r.status !== 200 || kind !== "job") {
        await r.body?.cancel();
        if (r.status === 429) return "rate_limited";
        const next = r.headers.get("location");
        if (![301, 302, 303, 307, 308].includes(r.status) || !next)
          return "unconfirmed";
        url = new URL(next, url);
        continue;
      }
      if (
        !r.body ||
        !/^text\/html\b/i.test(r.headers.get("content-type") ?? "")
      ) {
        await r.body?.cancel();
        return "unconfirmed";
      }
      // Bound decompressed reads, even when the server omits Content-Length.
      const reader = r.body.getReader();
      const decoder = new TextDecoder();
      let html = "",
        bytes = 0;
      for (;;) {
        const chunk = await reader.read();
        if (chunk.done) break;
        bytes += chunk.value.byteLength;
        if (bytes > 2_000_000) {
          await reader.cancel();
          return "manual_size";
        }
        html += decoder.decode(chunk.value, { stream: true });
      }
      html += decoder.decode();
      if (
        /posting has expired|no longer accepting applications|no longer available/i.test(
          html,
        )
      )
        return "possibly_closed";
      const page = stripHtml(html.match(/<title\b[^>]*>(.*?)<\/title>/is)?.[1]);
      const title = normal(role.title);
      if (!page || !title) return "manual_title";
      const text = normal(page);
      // Employer prefixes and suffixes are common. Do not accept "Engineer II"
      // as evidence of a vacancy called "Engineer".
      return text === title ||
        [" - ", " at ", " @ ", " | ", " – "].some(
          (sep) =>
            text.startsWith(title + sep) ||
            text.endsWith(sep + title) ||
            text.includes(sep + title + " at "),
        ) ||
        text.startsWith("job application for " + title + " at ")
        ? "matched"
        : "manual_title";
    }
    return "redirect_limit";
  } catch {
    return "unconfirmed";
  }
}
