import { expect, it } from "vitest";
import type { CatalogueRole } from "./catalogueTypes";
import { placesFromMap } from "./livePlaces";

const job = {
  title: "Designer",
  company: { id: "firm", name: "Employer", website: "example.org" },
  offices: [
    { id: "other", lat: 48, lng: 2 },
    { id: "office", lat: 51.5, lng: -0.1 },
  ],
  posted_precision: "unknown",
  first_seen_at: "2026-12-20",
  description: "Not needed on the globe",
} as CatalogueRole;

function place(role: CatalogueRole) {
  return placesFromMap({
    items: [{ job: role, role_count: 3, office_id: "office" }],
    roles: 3,
    companies: 1,
  })[0];
}

it("retains only the globe fields at the matching office", () => {
  expect(place(job)).toEqual({
    key: "office", id: "firm", name: "Employer", locked: false,
    lat: 51.5, lng: -0.1, roles: 3, website: "example.org",
    newest: { title: "Designer", locked: false, posted: null, seen: "2026-12-20" },
  });
});

it("preserves both access flags and omits a masked employer's website", () => {
  const hidden = place({ ...job, locked: true, company: { ...job.company, id: "lk-1" } });
  expect(hidden.locked).toBe(true);
  expect(hidden.website).toBeUndefined();
  expect(hidden.newest.locked).toBe(true);
  expect(place({ ...job, offices: [] })).toBeUndefined();
});
