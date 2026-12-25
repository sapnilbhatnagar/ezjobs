import { DomUtils, parseDocument } from "htmlparser2";

// Keep existing heading fragments and the original section numbering. Only
// add anchors to the article, so supplied prose, tools and images stay intact.
export function guideContent(source: string) {
  let heading = 0, question = 0;
  const body = source
    .replace(/<h2\b([^>]*)>/gi, (tag, attrs) =>
      /\bid\s*=/.test(attrs) ? tag : `<h2${attrs} id="section-${++heading}">`)
    .replace('<div class="faq">', '<div class="faq" id="faq">')
    .replace(/<details\b([^>]*)>\s*<summary>/gi, (_, attrs) =>
      `<details${attrs} id="question-${++question}"><summary>`);
  const { children } = parseDocument(body);
  const sections = DomUtils.getElementsByTagName("h2", children).map((node) => ({
    id: node.attribs.id,
    label: DomUtils.textContent(node).trim(),
  }));
  const references = new Set<string>();
  const roles = new Map<string, string>();
  for (const link of DomUtils.getElementsByTagName("a", children)) {
    const href = link.attribs.href;
    const name = DomUtils.textContent(link).trim();
    if (!name || !href) continue;
    if (/^\/jobs\/role\/[a-z0-9-]+$/.test(href) && !roles.has(href)) roles.set(href, name);
    // Compare sites may also link to a homepage as a destination. Cite only
    // the specific documents readers can follow in the body of the guide.
    if (/^https:\/\//.test(href) && new URL(href).pathname !== "/") references.add(href);
  }
  const intro = DomUtils.getElementsByClassName("guide-standfirst", children)[0];
  return { body, sections, citations: [...references], roles, intro: intro && DomUtils.textContent(intro).trim() };
}
