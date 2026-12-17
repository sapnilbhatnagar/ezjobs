import { describe, expect, it } from "vitest";
import {
  collection,
  detail,
  directory,
  sitemap,
  type Entry,
} from "./discovery.ts";
import { isOpenRole, isOpenCompany } from "../src/lib/accessRules.ts";
import type { CatalogueRole } from "../src/lib/catalogueTypes.ts";
const cities = [
  { id: "berlin", country: "Germany", country_code: "DE", label: "Berlin" },
];
const now = new Date().toISOString();
const rows: Entry[] = Array.from({ length: 120 }, (_, i) => ({
  id: "role-" + i,
  company_id: "company-" + i,
  title: "Developer <script>alert(0)</script>",
  team: "Engineering",
  workplace: "Hybrid",
  name: "Example & Co",
  cities: ["berlin"],
  published_at: now,
  posted_precision: "exact",
  location_scope: "city",
}));
describe("Public discovery", () => {
  const d = directory(rows, cities);
  it("includes every preview and omits expired or hidden locations", () => {
    expect(d.roles.size).toBe(rows.length);
    expect(directory(rows, []).roles.size).toBe(0);
    expect(
      directory(
        rows.map((row) => ({ ...row, published_at: "2001-01-01" })),
        cities,
      ).roles.size,
    ).toBe(0);
    expect(sitemap(d)).toContain(
      "/job/" + rows.find((row) => !isOpenCompany(row.company_id))!.id + "<",
    );
  });
  it("escapes employer content, links to jobs and never marks a list as one posting", () => {
    const html = collection(d, "/jobs")!;
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain('href="/job/');
    expect(html).not.toContain("JobPosting");
    expect(collection(d, "/jobs/empty")).toBeNull();
  });
  it("publishes useful previews without paid links, complete text or job markup", () => {
    const j = rows.find((a) => !isOpenRole(a.id, a.company_id))!;
    const r = {
      ...j,
      company: { id: j.company_id, name: j.name },
      status: "open",
      source_url: "https://example.org/apply",
      description:
        "Build the app. https://example.org/apply " +
        "Details ".repeat(120) +
        "PRIVATE END",
      location_label: "Berlin",
      fetched_at: now,
    } as unknown as CatalogueRole;
    const html = detail(d, j, r)!;
    expect(html).toContain("Build the app");
    expect(html).not.toMatch(/PRIVATE END|example.org|JobPosting/);
    expect(html).toContain("Unlock with a pass");
    expect(detail(d, j, { ...r, fetched_at: "2001-01-01" })).toBeNull();
    expect(
      sitemap(directory([{ ...j, substantive: false }], cities)),
    ).not.toContain("/job/");
  });
  it("does not mark remote or unknown dates as local postings or show closed jobs", () => {
    const j = rows.find((a) => isOpenRole(a.id, a.company_id))!;
    const r = {
      ...j,
      company: { id: j.company_id, name: j.name },
      source_url: "https://example.org/apply",
      description: "Role ".repeat(80),
      location_label: "Berlin",
      status: "open",
      fetched_at: now,
    } as unknown as CatalogueRole;
    expect(detail(d, j, r)).toContain("JobPosting");
    expect(detail(d, j, { ...r, workplace: "Remote" })).not.toContain(
      "JobPosting",
    );
    expect(detail(d, j, { ...r, posted_precision: "unknown" })).not.toContain(
      "JobPosting",
    );
    expect(detail(d, j, { ...r, status: "closed" })).toBeNull();
    expect(detail(d, j, { ...r, source_url: "javascript:void(0)" })).toBeNull();
  });
});

it("partitions 50,000 roles with no missing or repeated URLs", () => {
  const d = directory(Array.from({length:50000},(_,i)=>({
    ...rows[i%rows.length], id:"role-"+i,
  })),cities);
  const root = sitemap(d);
  const ids = [...root.matchAll(/\/jobs\/sitemap\/(\d+)<\/loc>/g)].map(m=>Number(m[1]));
  expect(ids).toHaveLength(16);
  const urls = ids.flatMap(id=>{
    const entries=[...sitemap(d,id).matchAll(/<loc>https:\/\/www.ezjobs.company([^<]+)<\/loc>/g)].map(m=>m[1]);
    expect(entries.length).toBeLessThan(5000);
    return entries;
  });
  expect(urls.length).toBe(50000+d.pages.size);
  expect(new Set(urls)).toEqual(new Set([...d.pages.keys(), ...[...d.roles.keys()].map(id=>"/job/"+id)]));
});
