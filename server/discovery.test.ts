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
  it("lists only the open subset and omits expired or hidden locations", () => {
    expect(d.roles.size).toBeGreaterThan(1);
    for (const row of rows)
      expect(d.roles.has(row.id)).toBe(isOpenRole(row.id, row.company_id));
    expect(directory(rows, []).roles.size).toBe(0);
    expect(
      directory(
        rows.map((row) => ({ ...row, published_at: "2001-01-01" })),
        cities,
      ).roles.size,
    ).toBe(0);
    expect(sitemap(d)).not.toContain(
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
  it("does not mark remote or unknown dates as local postings or show closed jobs", () => {
    const j = [...d.roles.values()][0];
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
