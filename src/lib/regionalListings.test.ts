import { it, expect } from "vitest";
import { asCompanies, canMapJob, personalMapCompanies, type CatalogueRole } from "./catalogueTypes";
import { companies } from "../data/companies";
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
  expect(personalMapCompanies([company])).toEqual([]);
  expect(company.jobs[0].posting).toMatchObject({ location: "Victoria, Australia", url: "", fullDescription: undefined });
});

it("keeps mixed-scope saves and applications in the list but counts only city jobs on a pin", () => {
  const example = companies[0];
  const local = { ...example.jobs[0], locationScope: "city" as const };
  const nationwide = { ...local, id: "national", locationScope: "country" as const };
  const mixed = { ...example, jobs: [nationwide, local], roleCount: 19 };
  expect(personalMapCompanies([mixed])).toMatchObject([{ roleCount: 1, jobs: [local] }]);
  expect(personalMapCompanies([mixed], new Set([nationwide.id]))).toEqual([]);
  expect(personalMapCompanies([mixed], new Set([local.id]))).toMatchObject([{ jobs: [local] }]);
  expect(mixed.jobs).toEqual([nationwide, local]);
  expect(mixed.roleCount).toBe(19);
});

it("allows approximate city pins but never focuses on an invalid coordinate or regional eligibility", () => {
  const city = { lat: 51.5, lng: 0, locationPrecision: "city" };
  expect(canMapJob(city, { locationScope: "city" })).toBe(true);
  expect(canMapJob(city, { locationScope: "regional" })).toBe(false);
  expect(canMapJob({ ...city, lng: NaN }, {})).toBe(false);
  expect(canMapJob({ ...city, lat: Infinity }, {})).toBe(false);
  expect(canMapJob({ ...city, lng: 181 }, {})).toBe(false);
});
