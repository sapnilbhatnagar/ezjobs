import { it, expect } from "vitest";
import { asCompanies, type CatalogueRole } from "./catalogueTypes";
import { redactRole } from "./accessRules";

it("retains a locked office-free role in the list and workspace without inventing a place", () => {
  const role = redactRole({
    id: "role-1", title: "Designer", company: { id: "lk-123-test", name: "Example" },
    offices: [], location_label: "Victoria, Australia", listing_country: "AU",
    location_scope: "regional", source_url: "https://example.com/job", description: "Private",
    fetched_at: new Date().toISOString(),
  });
  const [company] = asCompanies([role as unknown as CatalogueRole], "world");
  expect(company.area).toBe("Victoria, Australia");
  expect(company.city).toBe("");
  expect(Number.isFinite(company.lat)).toBe(false);
  expect(Number.isFinite(company.lng)).toBe(false);
  expect(company.jobs[0].posting).toMatchObject({ location: "Victoria, Australia", url: "", fullDescription: undefined });
});
