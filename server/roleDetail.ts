import { Buffer } from "node:buffer";
import { compile } from "html-to-text";
let plain: ReturnType<typeof compile> | undefined;
const title = (value: string) => value.replace(/[\u2014\u2013]/g, ", ")
  .replace(/[\u2190-\u21ff✓✔✅]/g, "").replace(/\s+/g, " ").trim();
/** A single public detail request, only when a list feed omitted the description.
 * Derive the endpoint from a strict provider URL, never fetch arbitrary links. */
export async function hydrateRoleDetail(
  role: Record<string, unknown> | null,
  verification?: { onRateLimit: () => void },
) {
  if (!role || role.description || typeof role.source_url !== "string")
    return role;
  const match =
    /^https:\/\/jobs\.smartrecruiters\.com\/([A-Za-z0-9_-]{1,120})\/([A-Za-z0-9_-]{1,180})(?:[?#].*)?$/.exec(
      role.source_url,
    );
  if (!match) return role;
  try {
    const response = await fetch(
      `https://api.smartrecruiters.com/v1/companies/${match[1]}/postings/${match[2]}`,
      {
        signal: AbortSignal.timeout(4000),
        redirect: "error",
        headers: {
          Accept: "application/json",
          "User-Agent": "EzJobs/1.0 (employer catalogue)",
        },
      },
    );
    if (response.status === 429) verification?.onRateLimit();
    if (!response.ok) return role;
    const reader = response.body?.getReader();
    if (!reader) return role;
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 1000000) {
        await reader.cancel();
        return role;
      }
      chunks.push(value);
    }
    const data = JSON.parse(Buffer.concat(chunks).toString("utf8")),
      sections = data?.jobAd?.sections;
    if (!sections || typeof sections !== "object") return role;
    // Missing data is harmless for a one-off display. Persist only a verified
    // match for the same posting and original publication, never a repost.
    if (verification && (
      String(data.id) !== match[2] || match[2] !== role.source_job_id ||
      match[1] !== role.source_board ||
      data.company?.identifier?.toLowerCase() !== match[1].toLowerCase() ||
      typeof data.name !== "string" || typeof role.title !== "string" ||
      title(data.name) !== title(role.title) ||
      Date.parse(data.releasedDate) !== Date.parse(String(role.published_at)) ||
      !sections.jobDescription?.text?.trim()
    )) return role;
    const convert = plain ??= compile({
      wordwrap: false,
      selectors: [
        { selector: "a", options: { ignoreHref: true } },
        { selector: "img", format: "skip" },
      ],
    });
    const text = [
      "companyDescription",
      "jobDescription",
      "qualifications",
      "additionalInformation",
    ]
      .map((key) => {
        const section = sections[key];
        if (typeof section?.text !== "string") return "";
        return [
          typeof section.title === "string" ? section.title : "",
          convert(section.text),
        ]
          .filter(Boolean)
          .join("\n");
      })
      .filter(Boolean)
      .join("\n\n")
      .replace(/\u00a0/g, " ")
      .replace(/[\u2014\u2190-\u21ff\u2713\u2714\u2705]/g, " ")
      .trim()
      .slice(0, 60000);
    return text ? { ...role, description: text } : role;
  } catch {
    return role;
  }
}
