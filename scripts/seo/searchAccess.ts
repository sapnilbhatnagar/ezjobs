import assert from "node:assert/strict";
import { site } from "../../shared/marketing.ts";

// Validate the groups EzJobs publishes. A specific group can override * even
// when it comes after the sitemap lines or omits the usual blank separator.
export function checkSearchRules(text: string) {
  assert.doesNotMatch(text, /<html\b/i, "Expected plain text robots rules");
  const groups: { agents: string[]; allow: string[]; disallow: string[] }[] = [];
  const maps = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    const field = line.split("#")[0].trim().match(/^(user-agent|allow|disallow|sitemap)\s*:\s*(.*)$/i);
    if (!field) continue;
    const key = field[1].toLowerCase(), value = field[2].trim();
    if (key === "sitemap") { maps.add(value); continue; }
    const last = groups.at(-1);
    if (key === "user-agent") {
      if (last && !last.allow.length && !last.disallow.length) last.agents.push(value);
      else groups.push({ agents: [value], allow: [], disallow: [] });
    } else {
      assert.ok(last, "Missing robots user agent");
      (key === "allow" ? last.allow : last.disallow).push(value);
    }
  }
  assert.deepEqual(groups.map(g => g.agents), [
    ["*"], ["GPTBot", "ClaudeBot", "meta-externalagent"], ["meta-webindexer", "ShapBot"], ["AhrefsBot"],
  ], "Review robots groups. Search crawlers including OAI-SearchBot should still use *");
  const closed = ["/role/", "/api/", "/admin", "/account", "/tracker", "/?*city=", "/?*country=", "/?*job=", "/?*q=", "/?*employer="];
  assert.deepEqual(groups[0].disallow, closed, "Review public robots exclusions");
  for (const group of groups.slice(0, 3)) {
    assert.deepEqual(group.allow, ["/", "/guides", "/guides/"], "Review public robots access");
    for (const path of closed) assert.ok(group.disallow.includes(path), "Missing exclusion for " + path);
  }
  assert.ok(groups[1].disallow.includes("/job/"), "Keep training rules separate from search");
  for (const file of ["sitemap.xml", "jobs-sitemap.xml"]) assert.ok(maps.has(site + "/" + file), "Missing " + file);
}
