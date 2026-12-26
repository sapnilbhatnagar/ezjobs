import { expect, it } from "vitest";
import { checkSearchRules } from "./searchAccess.ts";
import { site } from "../../shared/marketing.ts";

const rules = ["Allow: /", "Allow: /guides", "Allow: /guides/",
  ...["/role/", "/api/", "/admin", "/account", "/tracker", "/?*city=", "/?*country=", "/?*job=", "/?*q=", "/?*employer="].map(p => "Disallow: " + p)];
const robots = [
  "User-agent: *", ...rules,
  "User-agent: GPTBot", "User-agent: ClaudeBot", "User-agent: meta-externalagent", "Disallow: /job/", ...rules,
  "User-agent: meta-webindexer", "User-agent: ShapBot", ...rules,
  "User-agent: AhrefsBot", "Disallow: /",
  "Sitemap: " + site + "/sitemap.xml", "Sitemap: " + site + "/jobs-sitemap.xml",
].join("\r\n");

it("keeps search and user requests public while respecting private and training exclusions", () => {
  checkSearchRules("# OAI-SearchBot uses the public group\n" + robots);
  for (const broken of [
    robots + "\nUser-Agent: OAI-Searchbot\nDisallow: /",
    robots.replace("User-agent: GPTBot", "user-agent: ChatGPT-User\nUser-agent: GPTBot"),
    robots.replace("Disallow: /job/", ""), robots.replace("Disallow: /account", "Allow: /account"),
    robots.replace("Allow: /guides", "Disallow: /guides"), robots.replace("/jobs-sitemap.xml", "/jobs.xml"),
    robots.replace("/?*q=", "/?*utm_source="), "<html>" + robots,
  ]) expect(() => checkSearchRules(broken)).toThrow();
});
